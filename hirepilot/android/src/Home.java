package app.hirepilot.personal;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.content.pm.*;
import android.view.*;
import android.os.*;
import android.graphics.drawable.*;
import android.net.*;
import android.widget.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import org.json.*;
public final class Home extends Activity {
 static final String DASHBOARD="https://example.invalid";
 final Handler handler=new Handler(Looper.getMainLooper());
 LinearLayout root,results;TextView summary,stamp;Button refresh,periodic;
 final int navy=0xff11213f,white=0xffffffff,blue=0xff135bc3,mint=0xff59e6c1;
 boolean visible;
 static String ist(long t){return t==0?"—":Instant.ofEpochMilli(t).atZone(ZoneId.of("Asia/Kolkata")).format(DateTimeFormatter.ofPattern("dd MMM, HH:mm:ss"))+" IST";}
 int dp(int x){return Math.round(x*getResources().getDisplayMetrics().density);}
 GradientDrawable bg(int color){GradientDrawable d=new GradientDrawable();d.setCornerRadius(dp(16));d.setColor(color);return d;}
 void add(LinearLayout box,View v,int margin){LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(margin);box.addView(v,p);}
 LinearLayout box(LinearLayout parent,int color){
  LinearLayout b=new LinearLayout(this);b.setOrientation(LinearLayout.VERTICAL);b.setBackground(bg(color));b.setPadding(dp(17),dp(13),dp(17),dp(18));add(parent,b,15);return b;
 }
 TextView label(LinearLayout p,String text,int size,int color){
  TextView t=new TextView(this);t.setTextSize(size);t.setTextColor(color);t.setText(text);t.setLineSpacing(dp(2),1);add(p,t,5);return t;
 }
 Button button(LinearLayout p,String text,int color,int ink,View.OnClickListener fn){
  Button b=new Button(this);b.setText(text);b.setAllCaps(false);b.setTextColor(ink);b.setTextSize(16);b.setBackground(bg(color));b.setOnClickListener(fn);add(p,b,11);return b;
 }
 void open(String url){
  if(!url.startsWith("https://"))return;
  try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));}
  catch(ActivityNotFoundException e){Toast.makeText(this,"Open with an HTTPS browser",Toast.LENGTH_LONG).show();}
 }
 final Runnable tick=new Runnable(){public void run(){if(visible){runScan();handler.postDelayed(this,120000);}}};
 void runScan(){
  refresh.setEnabled(false);refresh.setText("Checking company feeds…");
  new Thread(()->{Feeds.scan(getApplicationContext());runOnUiThread(()->{if(visible)draw();});}).start();
 }
 void toggle(){
  JobScheduler service=getSystemService(JobScheduler.class);
  if(service.getPendingJob(71)!=null)service.cancel(71);
  else{
   if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED)
    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},85);
   service.schedule(new JobInfo.Builder(71,new ComponentName(this,Watch.class)).setPersisted(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED).setPeriodic(900000).build());
  }
  draw();
 }
 @Override protected void onCreate(Bundle state){
  super.onCreate(state);
  ScrollView page=new ScrollView(this);root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);
  root.setPadding(dp(18),dp(35),dp(18),dp(50));page.addView(root);setContentView(page);
  label(root,"HirePilot",30,navy).setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
  label(root,"Azure Data Engineer   /   India",16,blue);
  LinearLayout hero=box(root,navy);label(hero,"LAST 24 HOURS",13,mint);
  summary=label(hero,"Ready to scan",24,white);stamp=label(hero,"",14,0xffcbd9ef);
  button(hero,"Open my private dashboard  ↗",mint,navy,v->open(DASHBOARD));
  label(hero,"Resumes, screening answers and the application log open in your browser.",14,white);
  refresh=button(root,"Check openings",blue,white,v->runScan());
  periodic=button(root,"Background alerts",white,blue,v->toggle());
  label(root,"Phone checks every 2 min while open. Optional background checks use unmetered internet and Android scheduling (15 min or longer).",14,0xff455675);
  results=new LinearLayout(this);results.setOrientation(LinearLayout.VERTICAL);add(root,results,0);
 }
 void draw(){
  refresh.setText("Check openings");refresh.setEnabled(true);
  SharedPreferences p=Feeds.store(this);int ok=p.getInt("sources",0);
  boolean enabled=getSystemService(JobScheduler.class).getPendingJob(71)!=null;
  periodic.setText(enabled?"Disable background checks":"Enable background checks");
  results.removeAllViews();int count=0;
  if(enabled&&!getSystemService(NotificationManager.class).areNotificationsEnabled())label(results,"Notifications are off in Android settings.",14,navy);
  try{
   JSONArray jobs=new JSONArray(p.getString("hits","[]"));
   for(int i=0;i<jobs.length();i++){
    JSONObject j=jobs.getJSONObject(i);long age=System.currentTimeMillis()-j.getLong("posted");
    if(age<0||age>86400000L)continue;
    count++;LinearLayout item=box(results,white);
    label(item,j.optString("company")+"   ·   "+j.optInt("score")+"% keyword match",14,blue);
    label(item,j.optString("title"),19,navy);label(item,j.optString("loc"),15,navy);
    label(item,"Posted "+ist(j.optLong("posted"))+"\nDetected "+ist(j.optLong("seen")),13,navy);
    button(item,"View job  ↗",navy,white,v->open(j.optString("url")));
   }
  }catch(JSONException ignored){label(results,"Scan again to refresh.",14,navy);}
  summary.setText(ok>0?count+" potential matches":"Waiting for a successful scan");
  stamp.setText(ok+"/"+Feeds.boards.length+" feeds · "+p.getInt("total",0)+" listings\n"+ist(p.getLong("scan",0)));
  if(ok<Feeds.boards.length||p.getInt("errors",0)>0)label(results,"Partial coverage. Some listings could not be checked.",14,navy);
  label(results,"Phone alerts are local. Your hourly task runs separately. A match does not mean an application was sent.",14,navy);
 }
 @Override protected void onResume(){super.onResume();visible=true;draw();long age=System.currentTimeMillis()-Feeds.store(this).getLong("scan",0);handler.postDelayed(tick,Math.max(0,120000-age));}
 @Override protected void onPause(){visible=false;handler.removeCallbacks(tick);super.onPause();}
}
