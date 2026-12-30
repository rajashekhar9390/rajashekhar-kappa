package app.hirepilot.personal;
import android.app.job.*;
public class Watch extends JobService {
 public boolean onStartJob(JobParameters params){
  new Thread(()->{Feeds.scan(getApplicationContext());jobFinished(params,false);}).start();return true;
 }
 public boolean onStopJob(JobParameters params){return false;}
}
