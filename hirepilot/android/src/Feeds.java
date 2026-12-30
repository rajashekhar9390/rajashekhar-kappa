package app.hirepilot.personal;
import android.app.*;
import android.content.*;
import android.text.Html;
import org.json.*;
import java.io.*;
import java.net.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
public final class Feeds {
 static final String[] boards={"stripe","twilio","databricks","airbnb","reddit","groww","cloudflare","okta","mongodb","rubrik","zscaler","ashby:openai","ashby:ramp"};
 static final String channel="jobs";
 static final AtomicBoolean busy=new AtomicBoolean();
 static SharedPreferences store(Context c){return c.getSharedPreferences("pilot",0);}
 static JSONObject read(String endpoint)throws Exception{
  HttpURLConnection h=(HttpURLConnection)new URL(endpoint).openConnection();
  h.setConnectTimeout(9000);h.setReadTimeout(12000);h.setInstanceFollowRedirects(false);
  try{
   if(h.getResponseCode()!=200)throw new IOException("Feed unavailable");
   try(BufferedReader r=new BufferedReader(new InputStreamReader(h.getInputStream(),"UTF-8"))){
    StringBuilder page=new StringBuilder(); char[] buf=new char[8192];int n;
    while((n=r.read(buf))!=-1){page.append(buf,0,n);if(page.length()>24000000)throw new IOException("Large feed");}
    return new JSONObject(page.toString());
   }
  }finally{h.disconnect();}
 }
 static void fetch(String source,Map<String,JSONObject> hits,AtomicInteger total,AtomicInteger errors)throws Exception{
  boolean ash=source.startsWith("ashby:");String co=source.replace("ashby:","");
  String path=ash?"https://api.ashbyhq.com/posting-api/job-board/"+co:"https://boards-api.greenhouse.io/v1/boards/"+co+"/jobs";
  JSONArray rows=read(path).getJSONArray("jobs");total.addAndGet(rows.length());
  for(int i=0;i<rows.length();i++){
   JSONObject row=rows.getJSONObject(i);
   String time=row.optString(ash?"publishedAt":"first_published","");
   if(time.isEmpty()||!row.optBoolean("isListed",true))continue;
   try{
    long posted=OffsetDateTime.parse(time).toInstant().toEpochMilli(),now=System.currentTimeMillis();
    String title=row.getString("title"),loc=ash?row.optString("location"):row.getJSONObject("location").optString("name");
    if(!Rules.eligible(title,loc,now-posted))continue;
    String id=row.optString("id",""),url=row.optString(ash?"jobUrl":"absolute_url");
    if(!url.startsWith("https://")||id.isEmpty())continue;
    if(!ash&&!id.matches("[0-9]+"))continue;
    String jd=ash?row.optString("descriptionPlain"):Html.fromHtml(Html.fromHtml(read(path+"/"+id).getString("content"),0).toString(),0).toString();
    int score=Rules.score(title,jd);if(score<70)continue;
    String key=co+"/"+id;
    hits.put(key,new JSONObject().put("key",key).put("company",co).put("title",title).put("loc",loc).put("posted",posted).put("url",url).put("score",score));
   }catch(Exception badRow){errors.incrementAndGet();}
  }
 }
 static void scan(Context c){
  if(!busy.compareAndSet(false,true))return;
  ExecutorService pool=Executors.newFixedThreadPool(3);
  try{
   Map<String,JSONObject> hits=new ConcurrentHashMap<>();AtomicInteger total=new AtomicInteger(),ok=new AtomicInteger(),errors=new AtomicInteger();
   List<Callable<Integer>> work=new ArrayList<>();
   for(String s:boards)work.add(()->{fetch(s,hits,total,errors);return ok.incrementAndGet();});
   pool.invokeAll(work,110,TimeUnit.SECONDS);
   SharedPreferences prefs=store(c);SharedPreferences.Editor edit=prefs.edit();
   edit.putLong("scan",System.currentTimeMillis()).putInt("sources",ok.get()).putInt("total",total.get()).putInt("errors",errors.get());
   if(ok.get()>0){
    ArrayList<JSONObject> sorted=new ArrayList<>(hits.values());
    sorted.sort(Comparator.comparingLong((JSONObject j)->j.optLong("posted")).reversed());
    for(JSONObject j:sorted){
     String k=j.getString("key");j.put("seen",prefs.getLong(k,System.currentTimeMillis()));edit.putLong(k,j.getLong("seen"));
     if(!prefs.getBoolean("sent:"+k,false)&&notifyOnce(c,j))edit.putBoolean("sent:"+k,true);
    }
    edit.putString("hits",new JSONArray(sorted).toString());
   }
   edit.apply();
  }catch(Exception e){store(c).edit().putInt("sources",0).apply();}
  finally{pool.shutdownNow();busy.set(false);}
 }
 static boolean notifyOnce(Context c,JSONObject j){
  try{
   NotificationManager n=c.getSystemService(NotificationManager.class);
   if(!n.areNotificationsEnabled())return false;
   n.createNotificationChannel(new NotificationChannel(channel,"Job matches",NotificationManager.IMPORTANCE_DEFAULT));
   int id=j.optString("key").hashCode();
   PendingIntent tap=PendingIntent.getActivity(c,id,new Intent(c,Home.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
   n.notify(id,new Notification.Builder(c,channel).setSmallIcon(R.drawable.alert).setContentTitle(j.optString("title")).setContentText(j.optString("company")+" · "+j.optInt("score")+"% keyword match").setContentIntent(tap).setAutoCancel(true).build());
   return true;
  }catch(Exception denied){return false;}
 }
}
