(function(){
  'use strict';
  var t=window.ToolkitUI?ToolkitUI.t:function(s){return s;};
  var labels={title:t('כותרת הבאנר'),body:t('ההסבר בבאנר'),acceptAll:t('כפתור אישור הכול'),rejectAll:t('כפתור דחיית הכול'),customize:t('כפתור התאמה אישית'),save:t('כפתור שמירת העדפות'),privacy:t('קישור למדיניות הפרטיות')};
  var options={
    shape:{square:t('ישרים'),rounded:t('מעוגלים'),pill:t('גלולה'),custom:t('עיגול בהתאמה אישית')},
    size:{compact:t('קטנים'),regular:t('רגילים'),large:t('גדולים')},
    textSize:{'14':t('קטן'),'16':t('רגיל'),'18':t('גדול'),'20':t('גדול מאוד')},
    widthMode:{auto:t('אוטומטי'),custom:t('רוחב בהתאמה אישית')},
    shadow:{normal:t('רגיל'),soft:t('עדין'),strong:t('מודגש'),none:t('ללא צל')},
    layout:{default:t('אוטומטית'),equal:t('רוחב שווה'),stacked:t('זה מתחת לזה')}
  };
  var defaults={shape:'rounded',size:'regular',textSize:'16'};
  var appearanceDefaults={widthMode:'auto',width:'760',padding:'20',borderWidth:'1',shadow:'normal',layout:'default',edgeSpacing:'16',buttonRadius:'12',customColors:false,colorsEdited:false,primaryText:'#ffffff',secondaryBackground:'#ffffff',secondaryText:'#183348',link:'#183348',border:'#183348'};
  var numeric={width:[320,1200,20],padding:[12,40,2],borderWidth:[0,4,1],edgeSpacing:[0,40,1],buttonRadius:[0,40,1]};
  var colorNames=['primaryText','secondaryBackground','secondaryText','link','border'];
  var corners=['corner','corner-left','corner-top-right','corner-top-left'];

  function appearance(value){
    if(value===undefined)return Object.assign({},appearanceDefaults);
    if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid appearance');
    var clean=Object.assign({},appearanceDefaults);
    Object.keys(value).forEach(function(key){if(!Object.hasOwn(clean,key))throw new Error('Invalid appearance');clean[key]=value[key];});
    ['widthMode','shadow','layout'].forEach(function(key){if(typeof clean[key]!=='string'||!Object.hasOwn(options[key],clean[key]))throw new Error('Invalid appearance');});
    Object.keys(numeric).forEach(function(key){var rule=numeric[key],n=Number(clean[key]);if(typeof clean[key]!=='string'||!/^\d+$/.test(clean[key])||n<rule[0]||n>rule[1]||(n-rule[0])%rule[2])throw new Error('Invalid appearance');});
    colorNames.forEach(function(key){if(typeof clean[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(clean[key]))throw new Error('Invalid appearance');});
    if(typeof clean.customColors!=='boolean'||typeof clean.colorsEdited!=='boolean')throw new Error('Invalid appearance');
    return clean;
  }
  function luminance(hex){var rgb=hex.slice(1).match(/../g).map(function(part){var c=parseInt(part,16)/255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
  function contrast(a,b){var x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}

  window.ToolkitStudio=function(container,language,onChange,context){
    context=context||{};
    var copies={},current=language(),inputs={},controls={},outputs={},colorInitialized=false;
    var details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=t('טקסט הבאנר והכפתורים');details.append(summary);
    var note=document.createElement('p');note.textContent=t('הטקסט נשמר לשפה שנבחרה בלבד. שדה ריק משתמש בנוסח המקורי. תארו את מה שקורה באתר ושמרו על משמעות ברורה של אישור ודחייה. נוסח מותאם ייכלל בתיק לבדיקה.');details.append(note);
    Object.keys(labels).forEach(function(key){var label=document.createElement('label'),input=document.createElement(key==='body'?'textarea':'input');input.id='copy-'+key;input.maxLength=key==='body'?1000:key==='title'?160:60;input.placeholder=t('הנוסח המקורי');label.htmlFor=input.id;label.textContent=labels[key];details.append(label,input);inputs[key]=input;input.addEventListener('input',function(){if(!copies[current])copies[current]={};copies[current][key]=input.value;onChange();});});
    var reset=document.createElement('button');reset.type='button';reset.className='text-button';reset.textContent=t('חזרה לנוסח המקורי בשפה הזאת');reset.addEventListener('click',function(){delete copies[current];loadCopy();onChange();});details.append(reset);

    function makeSelect(key,labelText,initial){
      var label=document.createElement('label'),select=document.createElement('select');
      label.textContent=t(labelText);select.id='studio-'+key;
      Object.keys(options[key]).forEach(function(value){var option=document.createElement('option');option.value=value;option.textContent=options[key][value];select.append(option);});
      select.value=initial;controls[key]=select;label.append(select);select.addEventListener('change',changed);return label;
    }
    function makeRange(key,labelText,unit){
      var label=document.createElement('label'),title=document.createElement('span'),output=document.createElement('output'),input=document.createElement('input'),rule=numeric[key];
      title.textContent=t(labelText);output.id='studio-'+key+'-value';output.htmlFor='studio-'+key;output.textContent=appearanceDefaults[key];
      input.id='studio-'+key;input.type='range';input.min=rule[0];input.max=rule[1];input.step=rule[2];input.value=appearanceDefaults[key];
      label.append(title,document.createTextNode(' '),output,document.createTextNode(' '+unit),input);controls[key]=input;outputs[key]=output;input.addEventListener('input',changed);return label;
    }
    function makeColor(key,labelText){
      var label=document.createElement('label'),input=document.createElement('input');label.textContent=t(labelText);input.id='studio-'+key;input.type='color';input.value=appearanceDefaults[key];controls[key]=input;label.append(input);input.addEventListener('input',function(){colorInitialized=true;changed();});return label;
    }
    function changed(){refresh();onChange();}
    function loadCopy(){Object.keys(inputs).forEach(function(key){inputs[key].value=(copies[current]||{})[key]||'';});}
    function palette(){return context.palette?context.palette():{brand:'#145f78',background:'#ffffff',foreground:'#183348'};}
    function usePalette(){
      var p=palette();controls.primaryText.value=contrast(p.brand,'#ffffff')>=contrast(p.brand,'#000000')?'#ffffff':'#000000';
      controls.secondaryBackground.value=p.background;controls.secondaryText.value=p.foreground;controls.link.value=p.foreground;controls.border.value=p.foreground;
      colorInitialized=false;refresh();
    }
    function position(){return context.position?context.position():'bottom';}
    function refresh(){
      Object.keys(outputs).forEach(function(key){outputs[key].textContent=controls[key].value;});
      widthRange.hidden=controls.widthMode.value!=='custom';buttonRange.hidden=controls.shape.value!=='custom';edgeRange.hidden=!corners.includes(position());
      colorFields.hidden=!controls.customColors.checked;
      if(controls.customColors.checked){
        var p=palette(),ratios=[contrast(controls.primaryText.value,p.brand),contrast(controls.secondaryText.value,controls.secondaryBackground.value),contrast(controls.link.value,p.background)];
        colorStatus.textContent=t('ניגודיות כפתור ראשי, כפתורים נוספים וקישור: ')+ratios.map(function(n){return n.toFixed(2);}).join(' / ')+(ratios.some(function(n){return n<4.5;})?' · '+t('כדאי לבחור צבעים מנוגדים יותר.'):' · '+t('הניגודיות תקינה.'));
        colorStatus.dataset.low=String(ratios.some(function(n){return n<4.5;}));
      }else colorStatus.textContent='';
    }
    var layoutDetails=document.createElement('details'),layoutSummary=document.createElement('summary'),group=document.createElement('div');
    layoutDetails.className='studio-design';layoutDetails.open=true;layoutSummary.textContent=t('גדלים, צורה ופריסה');layoutDetails.append(layoutSummary);
    var layoutHint=document.createElement('p');layoutHint.textContent=t('שנו את המידות וצפו בתוצאה במחשב ובטלפון.');layoutDetails.append(layoutHint);
    group.className='studio-options';group.append(makeSelect('shape','צורת הכפתורים',defaults.shape),makeSelect('size','גודל הכפתורים',defaults.size),makeSelect('textSize','גודל הטקסט',defaults.textSize),makeSelect('layout','סידור הכפתורים',appearanceDefaults.layout),makeSelect('widthMode','רוחב הבאנר',appearanceDefaults.widthMode),makeSelect('shadow','צל לבאנר',appearanceDefaults.shadow));
    var buttonRange=makeRange('buttonRadius','עיגול פינות הכפתורים','px'),widthRange=makeRange('width','רוחב הבאנר המרבי','px'),paddingRange=makeRange('padding','ריווח בתוך הבאנר','px'),borderRange=makeRange('borderWidth','עובי המסגרת','px'),edgeRange=makeRange('edgeSpacing','מרחק הכרטיס מקצה המסך','px');
    group.append(buttonRange,widthRange,paddingRange,borderRange,edgeRange);layoutDetails.append(group);
    var resetDesign=document.createElement('button');resetDesign.type='button';resetDesign.id='studio-reset';resetDesign.className='text-button studio-reset';resetDesign.textContent=t('איפוס גדלים וצבעים נוספים');layoutDetails.append(resetDesign);container.append(layoutDetails);

    var colorDetails=document.createElement('details'),colorSummary=document.createElement('summary'),toggle=document.createElement('label'),checkbox=document.createElement('input'),colorFields=document.createElement('div'),colorStatus=document.createElement('p');
    colorDetails.className='studio-design';colorSummary.textContent=t('צבעים נוספים');colorDetails.append(colorSummary);
    toggle.className='studio-toggle';checkbox.type='checkbox';checkbox.id='studio-customColors';controls.customColors=checkbox;toggle.append(checkbox,document.createTextNode(t('בחירה אישית לצבעי הכפתורים, הקישור והמסגרת')));colorDetails.append(toggle);
    colorFields.className='studio-options studio-colors';colorFields.append(makeColor('primaryText','טקסט הכפתור הראשי'),makeColor('secondaryBackground','רקע הכפתורים הנוספים'),makeColor('secondaryText','טקסט הכפתורים הנוספים'),makeColor('link','צבע הקישור'),makeColor('border','צבע המסגרת'));
    colorDetails.append(colorFields);colorStatus.className='studio-color-status';colorStatus.setAttribute('role','status');colorDetails.append(colorStatus);container.append(colorDetails,details);
    checkbox.addEventListener('change',function(){if(checkbox.checked&&!colorInitialized)usePalette();changed();});
    resetDesign.addEventListener('click',function(){
      Object.keys(defaults).forEach(function(key){controls[key].value=defaults[key];});
      Object.keys(appearanceDefaults).forEach(function(key){if(key==='customColors')controls[key].checked=false;else if(key!=='colorsEdited')controls[key].value=appearanceDefaults[key];});
      colorInitialized=false;changed();
    });

    function validate(value){
      if(!value||typeof value!=='object'||!value.copy||typeof value.copy!=='object'||Array.isArray(value.copy))throw new Error('Invalid studio');
      ['shape','size','textSize'].forEach(function(key){if(typeof value[key]!=='string'||!Object.hasOwn(options[key],value[key]))throw new Error('Invalid style');});
      var look=appearance(value.appearance),clean={};Object.keys(value.copy).forEach(function(lang){if(!['he','en','ar','ru'].includes(lang))throw new Error('Invalid language');clean[lang]={};var entry=value.copy[lang];if(!entry||typeof entry!=='object'||Array.isArray(entry))throw new Error('Invalid copy');Object.keys(entry).forEach(function(key){if(!Object.hasOwn(labels,key)||typeof entry[key]!=='string'||entry[key].length>(key==='body'?1000:key==='title'?160:60))throw new Error('Invalid text');clean[lang][key]=entry[key];});});return {copy:clean,appearance:look};
    }
    refresh();
    return {
      syncLanguage:function(){if(current!==language()){current=language();loadCopy();}refresh();},
      copy:function(){return JSON.parse(JSON.stringify(copies));},
      state:function(){var look={};Object.keys(appearanceDefaults).forEach(function(key){look[key]=key==='colorsEdited'?colorInitialized:key==='customColors'?controls[key].checked:controls[key].value;});return {copy:this.copy(),shape:controls.shape.value,size:controls.size.value,textSize:controls.textSize.value,appearance:look};},
      validate:validate,
      restore:function(value){var data=value||Object.assign({copy:{}},defaults),clean=validate(data);copies=clean.copy;['shape','size','textSize'].forEach(function(key){controls[key].value=data[key];});Object.keys(clean.appearance).forEach(function(key){if(key==='customColors')controls[key].checked=clean.appearance[key];else if(key!=='colorsEdited')controls[key].value=clean.appearance[key];});colorInitialized=clean.appearance.colorsEdited||clean.appearance.customColors;current=language();loadCopy();refresh();},
      usePalette:usePalette,
      css:function(){
        var look=this.state().appearance,size=controls.size.value,r=controls.shape.value==='custom'?Number(look.buttonRadius):({square:0,rounded:12,pill:999})[controls.shape.value],font=({compact:14,regular:16,large:18})[size],padding=({compact:'8px 12px',regular:'12px 20px',large:'16px 26px'})[size],place=position();
        var result='.cc-root .cc-btn{border-radius:'+r+'px;font-size:'+font+'px;padding:'+padding+';min-height:44px;max-width:100%;white-space:normal;overflow-wrap:anywhere}.cc-root .cc-body{font-size:'+controls.textSize.value+'px}.cc-root .cc-title{font-size:'+(Number(controls.textSize.value)+3)+'px}.cc-root .cc-title,.cc-root .cc-body,.cc-root .cc-link{overflow-wrap:anywhere}\n';
        if(corners.includes(place)){
          var edge=Number(look.edgeSpacing),top=place.indexOf('top')!==-1,left=place.indexOf('left')!==-1;
          result+='.cc-root{top:'+(top?edge+'px':'auto')+';bottom:'+(top?'auto':edge+'px')+';left:'+(left?edge+'px':'auto')+';right:'+(left?'auto':edge+'px')+';width:min('+(look.widthMode==='custom'?look.width:'440')+'px,calc(100% - '+(edge*2)+'px));max-height:calc(100vh - '+(edge*2)+'px);max-height:calc(100dvh - '+(edge*2)+'px)}.cc-root .cc-banner{border-bottom:1px solid var(--cc-border);border-radius:var(--cc-radius)}\n';
        }
        if(look.widthMode==='custom')result+='.cc-root .cc-banner{max-width:'+look.width+'px}\n';
        if(look.padding!=='20')result+='.cc-root .cc-banner{padding:'+look.padding+'px;padding-bottom:calc('+look.padding+'px + env(safe-area-inset-bottom,0px))}\n';
        if(look.borderWidth!=='1')result+='.cc-root .cc-banner{border-width:'+look.borderWidth+'px '+look.borderWidth+'px '+(place==='bottom'?'0':look.borderWidth)+'px}\n';
        if(look.shadow!=='normal')result+='.cc-root .cc-banner{box-shadow:'+({none:'none',soft:'0 4px 16px rgba(0,0,0,.12)',strong:'0 12px 40px rgba(0,0,0,.3)'})[look.shadow]+'}\n';
        if(look.layout==='equal')result+='.cc-root .cc-actions .cc-btn{flex:1 1 9rem;margin-inline-start:0}@media(max-width:560px){.cc-root .cc-actions .cc-btn{flex:0 0 auto}}\n';
        if(look.layout==='stacked')result+='.cc-root .cc-actions{flex-direction:column}.cc-root .cc-actions .cc-btn{width:100%;margin-inline-start:0}\n';
        if(look.customColors)result+='.cc-root{--cc-border:'+look.border+'}.cc-root .cc-btn-primary{color:'+look.primaryText+'}.cc-root .cc-btn:not(.cc-btn-primary){background:'+look.secondaryBackground+';color:'+look.secondaryText+'}.cc-root a{color:'+look.link+'}\n';
        return result;
      }
    };
  };
})();
