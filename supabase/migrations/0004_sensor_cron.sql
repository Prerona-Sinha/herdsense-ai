-- Optional: runs the virtual sensors in the background every 30 seconds, even when no app is open.
-- If this fails, the app still ticks the sensors whenever a farmer opens Health check or Alerts.
create extension if not exists pg_cron;

select cron.unschedule(jobid) from cron.job where jobname = 'herdsense-sensor-tick';
select cron.schedule('herdsense-sensor-tick', '30 seconds', 'select public.simulate_tick()');
