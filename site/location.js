const messages={
 1:'定位未获授权，可在浏览器中允许位置权限或手动选城市。',
 2:'设备暂时无法确定位置，请手动选择城市。',
 3:'定位超时，请重试或手动选择城市。'
};
export function locateOnce(device){
 if(!device)return Promise.reject(new Error('当前浏览器无法提供定位，请使用本地预览或 HTTPS 页面。'));
 return new Promise((resolve,reject)=>{
  device.getCurrentPosition(({coords})=>{
   const {latitude:lat,longitude:lon,heading}=coords;
   if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85.05||Math.abs(lon)>180){
    reject(new Error('该位置超出了地图范围，请选择城市。'));return;
   }
   resolve({lat,lon,heading,name:'当前位置'});
  },e=>reject(new Error(messages[e.code]||'无法获取位置，请尝试手动选城市。')),
  {enableHighAccuracy:false,timeout:12500,maximumAge:0});
 });
}
