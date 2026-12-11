import {createReadiness} from './channel-readiness.mjs';
Deno.serve(createReadiness({getEnv:(key:string)=>Deno.env.get(key)}));
