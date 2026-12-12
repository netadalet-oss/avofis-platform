import {createGateway} from '../../guest-gateway.mjs';
export const config={runtime:'nodejs'};
export default {fetch:createGateway({enabled:process.env.AVOFIS_GUEST_ENABLED,dbUrl:process.env.AVOFIS_DB_URL,dbKey:process.env.AVOFIS_DB_PUBLISHABLE_KEY,captchaSecret:process.env.AVOFIS_CAPTCHA_SECRET})};
