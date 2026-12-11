import {createPhoneHandler} from './notice-phone-handler.mjs';
Deno.serve(createPhoneHandler({getEnv:(key:string)=>Deno.env.get(key)}));
