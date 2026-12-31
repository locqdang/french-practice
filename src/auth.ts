import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
export const hashPattern=/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/;
export const hashToken=(value:string)=>createHash('sha256').update(value).digest('hex');
export const issueToken=()=>randomBytes(32).toString('base64url');
export async function passwordHash(password:string){
 const salt=randomBytes(16).toString('hex');
 return `scrypt$${salt}$${(await derive(password,salt,64) as Buffer).toString('hex')}`;
}
export async function verifyPassword(password:string,hash:string){
 if(!hashPattern.test(hash)) return false;
 const [,salt,key]=hash.split('$');
 return timingSafeEqual(await derive(password,salt,64) as Buffer,Buffer.from(key,'hex'));
}
