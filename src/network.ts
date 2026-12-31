/** An explicit opt-in for the user's RFC 1918 IPv4 network, never a wildcard. */
export function privateHttpOrigin(value:string):boolean {
 try{
  const url=new URL(value);
  if(value!==url.origin||url.protocol!=='http:'||!/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname))return false;
  const [a,b]=url.hostname.split('.').map(Number);
  return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168);
 }catch{return false;}
}
