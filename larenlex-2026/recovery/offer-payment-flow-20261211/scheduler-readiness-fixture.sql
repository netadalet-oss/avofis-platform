CREATE SCHEMA cron; CREATE TABLE cron.job(jobname text,active boolean); INSERT INTO cron.job VALUES('avofis-notice-dispatch-v1',true);
