import { auth } from '../firebase';
const base=import.meta.env.VITE_API_URL||'http://localhost:4000/api';
export async function api(path,{method='GET',body,formData=false}={}){const token=await auth.currentUser?.getIdToken();const response=await fetch(`${base}${path}`,{method,headers:{...(token?{Authorization:`Bearer ${token}`} :{}),...(body&&!formData?{'Content-Type':'application/json'}:{})},body:body?(formData?body:JSON.stringify(body)):undefined});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||`Request failed (${response.status})`);return data}
