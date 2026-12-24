// Boot: wait for the system's data, then draw.
JAI_READY.then(()=>{
S=load();
const start=d=>{if(d&&d.plat&&NAV[d.plat]){U.plat=d.plat;U.user=d.user;U.page=d.page||'ai';U.mobile=!!d.mobile}render()};
const h=window.claude?.hot;
if(h&&h.ready)h.ready(start);else start(h?.data??{});
}).catch(e=>{document.getElementById('app').innerHTML='<p style="padding:40px">'+(LANG==='ar'?'تعذّر تحميل البيانات. حدّث الصفحة.':'Could not load the data. Refresh the page.')+'</p>'});
