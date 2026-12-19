// Boot
{
S=load();
const start=d=>{if(d&&d.plat&&NAV[d.plat]){U.plat=d.plat;U.user=d.user;U.page=d.page||'dash';U.mobile=!!d.mobile}render()};
const h=window.claude?.hot;
if(h&&h.ready)h.ready(start);else start(h?.data??{});
}
