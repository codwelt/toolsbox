import{G as g,b as i,r as _,d as b,w as n,f as t,m as y,e as k,y as C,j as V,o as x}from"./app-D5083F3d.js";import{c as l,i as p,B,_ as P}from"./BoardEditor-B7dJ6NMP.js";import{_ as h}from"./Field-Byfy7iom.js";import{P as d,_ as j}from"./ToolGrid-DEe-ba1r.js";import{_ as A}from"./SharedState-DWjtYfrV.js";import{A as $}from"./AppLayout-LR7zYAhv.js";import"./CopyButton-Br_GIq_C.js";import"./files-CpjRP5nK.js";import"./TaskStatus-DGSrhvh8.js";import"./WorkingScene-CcYEmx0R.js";import"./_plugin-vue_export-helper-DlAUqK2U.js";import"./color-B8j9IJZL.js";import"./document-5JLzIAdm.js";import"./saved-byhgy-j1.js";const q=["id"],H=Object.assign({layout:$},{__name:"Index",setup(w){const e=g({name:"",values:Object.fromEntries(l.map(s=>[s.key,""])),options:{paper:"letter",accent:"#0a6b75"}}),u=i(()=>l.filter(s=>p(e.values[s.key]).length).length),m=i(()=>l.reduce((s,a)=>s+p(e.values[a.key]).length,0)),c=i(()=>[{title:"Modelo Canvas",name:e.name,blocks:l,values:e.values}]),r=_(!1);function f(){e.name="Café a domicilio",Object.assign(e.values,{segments:`Oficinas pequeñas del centro
Personas que trabajan desde casa`,value:`Café recién molido en menos de 30 minutos
Suscripción sin permanencia
Café de productores de la región`,channels:`Página web
WhatsApp
Instagram`,relations:`Atención directa por WhatsApp
Puntos por cada compra`,revenue:`Venta por taza
Suscripción mensual para oficinas
Venta de café en grano`,resources:`Barista
Máquina de espresso
Bicicletas de reparto`,activities:`Preparar y entregar
Comprar café fresco
Conseguir oficinas nuevas`,partners:`Caficultores
Proveedor de vasos
Espacios de trabajo compartido`,costs:`Café e insumos
Sueldos
Arriendo del local
Publicidad`})}return(s,a)=>(x(),b(j,{layout:"single",steps:[["Tu idea",!!e.name],["Los 9 bloques",u.value===9],["Descarga",r.value]],ready:r.value,onExample:f},{result:n(()=>[t(P,{modelValue:e.options,"onUpdate:modelValue":a[2]||(a[2]=o=>e.options=o),step:3,title:"Descarga tu Canvas",pages:c.value,count:m.value,"file-name":"modelo-canvas",onDownloaded:a[3]||(a[3]=o=>r.value=!0)},null,8,["modelValue","pages","count"])]),default:n(()=>[t(A,{state:e},null,8,["state"]),t(d,{step:1,title:"¿Cuál es tu negocio?","data-share-skip":""},{default:n(()=>[t(h,{label:"Nombre del negocio o de la idea"},{default:n(({id:o})=>[y(k("input",{id:o,"onUpdate:modelValue":a[0]||(a[0]=v=>e.name=v),type:"text",class:"form-control",maxlength:"90"},null,8,q),[[C,e.name]])]),_:1})]),_:1}),t(d,{step:2,title:"Llena los 9 bloques",hint:`Empieza por los clientes y la propuesta de valor. Llevas ${u.value} de 9.`,"data-share-skip":""},{default:n(()=>[t(B,{modelValue:e.values,"onUpdate:modelValue":a[1]||(a[1]=o=>e.values=o),blocks:V(l)},null,8,["modelValue","blocks"])]),_:1},8,["hint"])]),_:1},8,["steps","ready"]))}});export{H as default};
