import {getAuth} from 'firebase-admin/auth';
import User from '../models/User.js';
async function verifyIdentity(req){const token=req.headers.authorization?.replace(/^Bearer\s+/i,'');if(!token)throw Object.assign(new Error('Authentication required'),{status:401});return getAuth().verifyIdToken(token)}
export async function identity(req,_res,next){try{req.identity=await verifyIdentity(req);next()}catch(e){next(e.status?e:Object.assign(new Error('Invalid session'),{status:401}))}}
export async function auth(req,_res,next){try{req.identity=req.identity||await verifyIdentity(req);req.user=await User.findOne({firebaseUid:req.identity.uid,active:true});if(!req.user)throw Object.assign(new Error('Account unavailable'),{status:403});next()}catch(e){next(e.status?e:Object.assign(new Error('Invalid session'),{status:401}))}}
export const role=(...roles)=>(req,_res,next)=>roles.includes(req.user.role)?next():next(Object.assign(new Error('Forbidden'),{status:403}));
