import {createHandler} from './notice-edge-handler.mjs';
Deno.serve(createHandler({getEnv:(key:string)=>Deno.env.get(key)}));
