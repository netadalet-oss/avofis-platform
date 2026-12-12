-- One bounded job; no secrets or customer data in job definition.
SELECT cron.schedule('avofis-notice-dispatch-v1','*/5 * * * *','SELECT avofis_intake_private.dispatch_notice_queue();');
