import Stripe from 'stripe';
import pg from 'pg';
import {createPaymentService} from './service.mjs';
import {assertSandboxAccount,sandboxAuth,createPaymentHttpServer} from './http.mjs';
const env=process.env;
async function main(){
 if(env.LLX_PAYMENT_MODE!=='sandbox'||!/^([sr]k)_test_/.test(env.STRIPE_SECRET_KEY||''))throw Error('SANDBOX_CONFIGURATION_REQUIRED');
 if(env.LLX_SYNTHETIC_CHECKOUT_ENABLED==='true'&&env.LLX_SYNTHETIC_TAX_POLICY!=='NO_REAL_TAX_FIXTURE')throw Error('SYNTHETIC_TAX_POLICY_REQUIRED');
 const stripe=new Stripe(env.STRIPE_SECRET_KEY,{timeout:10000,maxNetworkRetries:1});
 await assertSandboxAccount(stripe,env.LLX_EXPECTED_STRIPE_ACCOUNT);
 const verifyBearer=sandboxAuth({baseUrl:env.LLX_SANDBOX_AUTH_URL,publicKey:env.LLX_SANDBOX_AUTH_PUBLISHABLE_KEY});
 if(!env.LLX_SANDBOX_DB_URL)throw Error('ISOLATED_DB_REQUIRED');
 const dbUrl=new URL(env.LLX_SANDBOX_DB_URL);
 if(dbUrl.hostname.includes('lsqfczxxziavhspngbwd')||dbUrl.hostname.includes('akigckpsktdxudumiwvm')||dbUrl.username.includes('lsqfczxxziavhspngbwd')||dbUrl.username.includes('akigckpsktdxudumiwvm'))throw Error('PRODUCTION_DB_DENIED');
 const pool=new pg.Pool({connectionString:env.LLX_SANDBOX_DB_URL,connectionTimeoutMillis:5000,statement_timeout:20000,max:5});
 try{
  const result=await pool.query("SELECT NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb AS safe FROM pg_roles WHERE rolname=current_user");
  if(result.rows[0]?.safe!==true)throw Error('RESTRICTED_DB_ROLE_REQUIRED');
  if((await pool.query("SELECT to_regclass('llx_payment_sandbox.orders') IS NOT NULL AND to_regclass('llx_payment_sandbox.events') IS NOT NULL AS ready")).rows[0]?.ready!==true)throw Error('SANDBOX_SCHEMA_REQUIRED');
  const service=createPaymentService({pool,stripe,webhookSecret:env.STRIPE_WEBHOOK_SECRET,origin:'https://avofis.com',mode:'sandbox'});
  const server=createPaymentHttpServer({service,verifyBearer,checkoutEnabled:env.LLX_SYNTHETIC_CHECKOUT_ENABLED==='true'});
  const port=Number(env.PORT||8080);if(!Number.isInteger(port)||port<1||port>65535)throw Error('INVALID_PORT');
  server.listen(port,'0.0.0.0',()=>console.log('LarenLex isolated sandbox HTTP adapter started'));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>void pool.end()));
 }catch(e){await pool.end();throw e;}
}
main().catch(()=>{console.error('Payment sandbox startup refused; verify server-side configuration.');process.exitCode=1;});
