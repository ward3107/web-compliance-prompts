const {chromium,firefox,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),site=path.join(root,'generated/site'),out=path.join(root,'test-results');
const axe=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
const server=http.createServer((req,res)=>{
 const file=path.resolve(site,new URL(req.url,'http://localhost').pathname.slice(1)||'start.html');
 if(!file.startsWith(site+path.sep)){res.writeHead(404);res.end();return;}
 let fd;
 try {
  fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  if(!fs.fstatSync(fd).isFile()){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]||'text/plain');res.end(fs.readFileSync(fd));
 }catch{res.writeHead(404);res.end();}finally{if(fd!==undefined)fs.closeSync(fd);}
});
async function download(page,id,name){const wait=page.waitForEvent('download');await page.locator('#'+id).click();const item=await wait;const target=path.join(out,name);await item.saveAs(target);return target;}
async function main(){
 fs.mkdirSync(out,{recursive:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
 try{for(const [name,engine] of Object.entries({chromium,firefox,webkit}).filter(([name])=>!process.env.WCT_BROWSERS||process.env.WCT_BROWSERS.split(",").includes(name))){
  const browser=await engine.launch();try{
   const page=await browser.newPage({viewport:{width:1320,height:900}}),errors=[],unexpected=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:'))unexpected.push(r.url());});
   await page.goto(base+'/start.html?ui=he');await page.waitForFunction(()=>!document.getElementById('next').disabled);
   assert.equal(await page.locator('#back').isVisible(),false);assert.equal(await page.locator('#platform').inputValue(),'unknown');
   await page.locator('#next').click();assert.equal(await page.locator('[data-step="0"]').isVisible(),true);
   await page.locator('#platform').selectOption('wordpress');await page.locator('#site-url').fill('https://example.com');await page.locator('#business-name').fill('Example <script>alert(1)</script>');await page.locator('#contact-email').fill('private-contact@example.com');
   await page.locator('#next').click();assert.equal(await page.locator('#answer-tracking').inputValue(),'unknown');
   await page.locator('#privacy-url').fill('javascript:alert(1)');await page.locator('#next').click();assert.equal(await page.locator('[data-step="1"]').isVisible(),true);
   await page.locator('#privacy-url').fill('');await page.locator('#next').click();
   await page.locator('.theme-picker summary').click();assert.equal(await page.locator('[data-theme]').count(),12);
   for(const button of await page.locator('[data-theme]').all()){
    await button.click();assert.match(await page.locator('#contrast').innerText(),/ניגודיות הטקסט תקינה/);
    assert.equal(await button.getAttribute('aria-pressed'),'true');
   }
   await page.locator('#background').fill('#ffffff');await page.locator('#foreground').fill('#ffffff');
   await page.locator('#next').click();assert.equal(await page.locator('[data-step="2"]').isVisible(),true);
   await page.locator('[data-theme=night]').click();assert.equal(await page.locator('#selected-theme-name').innerText(),'לילה');await page.locator('#placement').selectOption('corner');
   await page.getByText('טקסט הבאנר והכפתורים',{exact:true}).click();
   await page.locator('#copy-title').fill('<img src=x onerror=alert(1)>');
   const frame=page.frameLocator('#guided-preview');
   await frame.getByRole('heading',{name:'<img src=x onerror=alert(1)>',exact:true}).waitFor();assert.equal(await frame.locator('.cc-title img').count(),0);
   await page.locator('#copy-title').fill('הבחירה שלכם בפרטיות');await page.locator('#copy-acceptAll').fill('מאשר את כל העוגיות');
   await page.locator('#studio-shape').selectOption('pill');await page.locator('#studio-size').selectOption('large');await page.locator('#studio-textSize').selectOption('18');
   await frame.getByRole('button',{name:'מאשר את כל העוגיות',exact:true}).waitFor();
   assert.equal(await frame.locator('[data-cc=accept]').evaluate(el=>getComputedStyle(el).borderRadius),'999px');
   await page.locator('.theme-picker summary').click();
   await page.locator('#placement').selectOption('corner-top-left');await page.locator('#radius').fill('36');await page.locator('#font').selectOption('arial');
   await page.locator('#studio-shape').selectOption('custom');await page.locator('#studio-buttonRadius').fill('26');
   await page.locator('#studio-widthMode').selectOption('custom');await page.locator('#studio-width').fill('600');
   assert.match(await page.locator('#guided-change').innerText(),/השינויים עודכנו בתצוגה החיה/);
   await page.locator('#studio-padding').fill('28');await page.locator('#studio-borderWidth').fill('2');await page.locator('#studio-edgeSpacing').fill('18');
   await page.locator('#studio-layout').selectOption('stacked');await page.locator('#studio-shadow').selectOption('none');
   await page.getByText('צבעים נוספים',{exact:true}).click();await page.locator('#studio-customColors').check();
   await page.locator('#studio-secondaryBackground').fill('#20374b');await page.locator('#studio-secondaryText').fill('#ffffff');
   await page.locator('#studio-link').fill('#d4f1ff');await page.locator('#studio-border').fill('#aabbcc');
   await page.locator('#studio-primaryText').fill('#90c8ff');assert.match(await page.locator('.studio-color-status').innerText(),/כדאי לבחור/);
   await page.locator('#studio-primaryText').fill('#000000');
   await page.waitForFunction(()=>{const f=document.querySelector('#guided-preview').contentDocument,r=f.querySelector('.cc-root'),b=f.querySelector('.cc-banner'),button=f.querySelector('[data-cc=accept]');return r&&b&&button&&getComputedStyle(r).left==='18px'&&getComputedStyle(r).top==='18px'&&getComputedStyle(b).borderTopWidth==='2px'&&getComputedStyle(button).borderRadius==='26px';});
   assert.equal(await frame.locator('.cc-banner').evaluate(el=>getComputedStyle(el).maxWidth),'600px');
   assert.equal(await frame.locator('.cc-banner').evaluate(el=>getComputedStyle(el).paddingTop),'28px');
   assert.equal(await frame.locator('.cc-actions').evaluate(el=>getComputedStyle(el).flexDirection),'column');
   assert.equal(await frame.locator('[data-cc=reject]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(32, 55, 75)');
   await page.evaluate(axe);const designAudit=await page.evaluate(()=>axe.run(document.getElementById('copy-studio'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));
   assert.deepEqual(designAudit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
   await page.setViewportSize({width:360,height:740});await page.locator('#guided-narrow').click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.ok(await frame.locator('.cc-root').evaluate(el=>{const rect=el.getBoundingClientRect();return rect.left>=0&&rect.right<=innerWidth+1;}));
   await page.setViewportSize({width:1320,height:900});await page.locator('#guided-wide').click();
   await page.locator('#studio-widthMode').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'guided-'+name+'-designs.png'),fullPage:false});
   await page.frameLocator('#guided-preview').getByRole('button',{name:'דחיית הכול',exact:true}).waitFor();
   await page.locator('#next').click();assert.equal(await page.locator('#download-install').isEnabled(),false);
   assert.equal(await page.locator('#next').isVisible(),false);
   assert.match(await page.locator('#summary').innerText(),/6 שאלות/);
   await page.locator('#fix-details').click();assert.equal(await page.locator('[data-step="1"]').isVisible(),true);assert.equal(await page.locator('#privacy-url').evaluate(el=>el===document.activeElement),true);await page.locator('#next').click();await page.locator('#next').click();
   const legal=await download(page,'download-review','guided-'+name+'-legal.zip');
   execFileSync('python',['-c','import sys,zipfile,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;p=json.loads(z.read("project.json"));assert p["answers"]["tracking"]=="unknown";s=z.read("review-summary.html").decode();assert "<script>alert(1)</script>" not in s;assert "&lt;script&gt;" in s;assert "sources/il.json" in z.namelist();assert "No lawyer" in z.read("STATUS.txt").decode()',legal]);
   const saved=await download(page,'save-project','guided-'+name+'-project.json');
   const savedData=JSON.parse(fs.readFileSync(saved,'utf8'));assert.equal(savedData.studio.copy.he.acceptAll,'מאשר את כל העוגיות');assert.equal(savedData.studio.shape,'custom');assert.equal(savedData.values.background,'#152435');assert.equal(savedData.values.radius,'36');
   assert.equal(savedData.values.placement,'corner-top-left');assert.equal(savedData.studio.appearance.width,'600');assert.equal(savedData.studio.appearance.border,'#aabbcc');assert.equal(savedData.studio.appearance.colorsEdited,true);
   const advanced=path.join(out,'guided-'+name+'-design-project.json');fs.writeFileSync(advanced,JSON.stringify(savedData));
   delete savedData.studio;
   ['background','foreground','radius','font'].forEach(key=>delete savedData.values[key]);fs.writeFileSync(saved,JSON.stringify(savedData));
   await page.locator('#back').click();await page.locator('#back').click();await page.locator('#privacy-url').fill('https://example.com/privacy');await page.locator('#next').click();await page.locator('#next').click();
   assert.equal(await page.locator('#download-install').isEnabled(),true);
   const plugin=await download(page,'download-install','guided-'+name+'-wordpress.zip');
   execFileSync('python',['-c','import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;assert "web-compliance/web-compliance.php" in z.namelist();assert b"Plugin Name:" in z.read("web-compliance/web-compliance.php");assert not any("project.json" in n or "review-summary" in n for n in z.namelist());assert all(b"private-contact@example.com" not in z.read(n) for n in z.namelist());assert b"compliance:consent" in z.read("web-compliance/install.js");css=z.read("web-compliance/theme.css");assert all(s in css for s in (b"max-width:600px",b"border-radius:26px",b"#20374b",b"#aabbcc",b"left:18px"))',plugin]);
   await page.screenshot({path:path.join(out,'guided-'+name+'-delivery.png'),fullPage:true});
   await page.reload();await page.waitForFunction(()=>!document.getElementById('next').disabled);await page.locator('#resume-details summary').click();await page.locator('#resume-project').setInputFiles(advanced);
   await page.getByText('הפרויקט נטען. אפשר לבדוק ולעדכן את הפרטים.').waitFor();await page.locator('#next').click();await page.locator('#next').click();
   assert.equal(await page.locator('#placement').inputValue(),'corner-top-left');assert.equal(await page.locator('#studio-width').inputValue(),'600');assert.equal(await page.locator('#studio-secondaryBackground').inputValue(),'#20374b');
   await page.getByText('צבעים נוספים',{exact:true}).click();await page.locator('#studio-customColors').uncheck();await page.locator('#next').click();
   const paused=await download(page,'save-project','guided-'+name+'-paused-colors.json');
   assert.equal(JSON.parse(fs.readFileSync(paused,'utf8')).studio.appearance.colorsEdited,true);
   await page.reload();await page.waitForFunction(()=>!document.getElementById('next').disabled);await page.locator('#resume-details summary').click();await page.locator('#resume-project').setInputFiles(paused);
   await page.getByText('הפרויקט נטען. אפשר לבדוק ולעדכן את הפרטים.').waitFor();await page.locator('#next').click();await page.locator('#next').click();
   await page.getByText('צבעים נוספים',{exact:true}).click();await page.locator('#studio-customColors').check();assert.equal(await page.locator('#studio-secondaryBackground').inputValue(),'#20374b');
   await page.locator('#studio-reset').click();assert.equal(await page.locator('#studio-widthMode').inputValue(),'auto');assert.equal(await page.locator('#studio-customColors').isChecked(),false);
   const tampered=JSON.parse(fs.readFileSync(advanced,'utf8'));tampered.studio.appearance.width='600px}body{display:none';
   await page.locator('#resume-project').setInputFiles({name:'invalid-design.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(tampered))});
   await page.waitForFunction(()=>document.getElementById('load-status').textContent.includes('הקובץ אינו פרויקט תקין'));
   assert.equal(await page.locator('#studio-widthMode').inputValue(),'auto');
   await page.reload();await page.waitForFunction(()=>!document.getElementById('next').disabled);await page.locator('#resume-details summary').click();await page.locator('#resume-project').setInputFiles(saved);
   await page.getByText('הפרויקט נטען. אפשר לבדוק ולעדכן את הפרטים.').waitFor();assert.equal(await page.locator('#business-name').inputValue(),'Example <script>alert(1)</script>');assert.equal(await page.locator('#background').inputValue(),'#152435');
   await page.locator('#next').click();await page.locator('#market').selectOption('unknown');await page.locator('#next').click();await page.locator('#next').click();assert.equal(await page.locator('#download-install').isEnabled(),false);
   await page.locator('#resume-project').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"format":"web-compliance-project","version":1,"theme":"__proto__"}')});
   await page.getByText(/הקובץ אינו פרויקט תקין/).waitFor();
   await page.reload();await page.waitForFunction(()=>!document.getElementById('next').disabled);await page.evaluate(axe);
   const result=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
   await page.setViewportSize({width:360,height:740});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:path.join(out,'guided-'+name+'-mobile.png'),fullPage:true});
   // Enable optional integrations only after a deliberate review. Do not allow
   // a downloaded project to smuggle in a tag manager container on resume.
   await page.goto(base+'/start.html?platform=wordpress&ui=he');
   await page.waitForFunction(()=>!document.getElementById('next').disabled);
   await page.locator('#site-url').fill('https://example.org');
   await page.locator('#business-name').fill('Integration test');
   await page.locator('#contact-email').fill('private-tags@example.org');
   await page.locator('#next').click();
   await page.locator('#privacy-url').fill('/privacy');
   await page.locator('#answer-tracking').selectOption('yes');
   await page.locator('#tracker-gtm').fill('https://invalid.example.com');
   await page.locator('#next').click();
   assert.equal(await page.locator('#tracker-gtm').getAttribute('aria-invalid'),'true');
   const ids={ga4:'G-ABC1234567',gtm:'GTM-ABCD123',meta:'123456789012345',clarity:'abc12def34',tiktok:'XYZ01234567890ABC123'};
   for(const [key,id] of Object.entries(ids))await page.locator('#tracker-'+key).fill(id);
   await page.locator('#next').click();
   assert.equal(await page.locator('#tracker-approval').isVisible(),true);
   await page.locator('#tracker-approval').check();
   await page.locator('#tracker-meta').fill('1234567890123456');
   assert.equal(await page.locator('#tracker-approval').isChecked(),false);
   await page.locator('#tracker-meta').fill(ids.meta);
   await page.locator('#tracker-approval').check();
   await page.evaluate(axe);
   const trackerAudit=await page.evaluate(()=>axe.run(document.getElementById('tracker-panel'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));
   assert.deepEqual(trackerAudit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.failureSummary)})),[]);
   await page.setViewportSize({width:360,height:740});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.setViewportSize({width:1320,height:900});
   await page.locator('#tracker-panel').screenshot({path:path.join(out,'trackers-'+name+'.png')});
   await page.locator('#next').click();
   await page.locator('.theme-picker summary').click();
   await page.locator('[data-theme=night]').click();
   await page.locator('#placement').selectOption('corner-top-left');await page.locator('#studio-widthMode').selectOption('custom');await page.locator('#studio-width').fill('600');
   await page.locator('#studio-edgeSpacing').fill('18');await page.locator('#studio-padding').fill('28');await page.locator('#studio-shape').selectOption('custom');await page.locator('#studio-buttonRadius').fill('26');
   await page.locator('#guided-preview').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await page.frameLocator('#guided-preview').locator('.cc-root').filter({hasText:'Microsoft Clarity'}).waitFor();
   await page.frameLocator('#guided-preview').locator('[data-cc=accept]').click();
   await page.locator('#next').click();
   assert.match(await page.locator('#summary').innerText(),/GTM-ABCD123/);
   const scanLink=page.locator('#verify-install a');
   assert.ok(await scanLink.isVisible());
   assert.equal(await scanLink.getAttribute('href'),'scan.html?ui=he');
   const configured=await download(page,'download-install','with-trackers-'+name+'.zip');
   execFileSync('python',['-c',[
    'import sys,json,zipfile',
    'z=zipfile.ZipFile(sys.argv[1]);p="web-compliance/"',
    'assert z.testzip() is None',
    'assert b"data-wct-preview" in z.read(p+"preview.html")',
    'assert b"GTM-ABCD123" in z.read(p+"install.js")',
    'assert b"private-tags@example.org" not in z.read(p+"install.js")',
    'm=json.loads(z.read(p+"PLATFORM.json"))',
    'assert set(m["configured_trackers"])=={"ga4","gtm","meta","clarity","tiktok"} and m["tracker_integration"]=="not_tested"'
   ].join('\n'),configured]);
   const tagged=await download(page,'save-project','with-trackers-'+name+'.json');
   const data=JSON.parse(fs.readFileSync(tagged,'utf8'));
   assert.deepEqual(data.integrations,ids);
   await page.goto(base+'/start.html?ui=en');
   await page.waitForFunction(()=>!document.getElementById('next').disabled);
   await page.locator('#resume-details summary').click();
   await page.locator('#resume-project').setInputFiles({name:'tampered.json',mimeType:'application/json',
     buffer:Buffer.from(JSON.stringify({...data,integrations:{ga4:'G-ABC1234&send_to=other'}}))});
   await page.waitForFunction(()=>document.getElementById('resume-project').value==='');
   assert.equal(await page.locator('#site-url').inputValue(),'');
   await page.locator('#resume-project').setInputFiles(tagged);
   await page.waitForFunction(()=>document.getElementById('platform').value==='wordpress');
   await page.locator('#next').click();
   assert.equal(await page.locator('#tracker-gtm').inputValue(),ids.gtm);
   assert.equal(await page.locator('#tracker-approval').isChecked(),false);
   await page.locator('#next').click();
   assert.equal(await page.locator('#tracker-approval').isVisible(),true);
   await page.locator('#clear-trackers').click();
   await page.locator('#next').click();
   assert.equal(await page.locator('[data-step="2"]').isVisible(),true);
   assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);console.log(name+': guided flow, unknowns, safe links, legal ZIP, WordPress ZIP, private data separation, resume validation, accessibility and mobile passed');
  }finally{await browser.close();}
 }}finally{await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
