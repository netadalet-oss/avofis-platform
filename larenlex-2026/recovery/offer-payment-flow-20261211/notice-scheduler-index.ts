import {createSchedulerHandler} from './notice-scheduler-handler.mjs';
Deno.serve(createSchedulerHandler({getEnv:(key:string)=>Deno.env.get(key)}));
