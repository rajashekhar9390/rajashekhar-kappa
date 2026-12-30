package app.hirepilot.personal;
import java.util.regex.*;
public final class Rules {
 static final String[] skills={"azure","sql","python","adf","azure data factory","databricks","pyspark","synapse","adls","delta lake","power bi","fabric","kafka","excel","postgresql","etl","git","spark","unity catalog","azure functions","airflow","aws","gcp","scala","java","snowflake","dbt","kubernetes","docker"};
 static boolean contains(String text,String rx){return Pattern.compile(rx,Pattern.CASE_INSENSITIVE).matcher(text).find();}
 static boolean eligible(String title,String location,long age){
  return age>=0&&age<=86400000L&&contains(title,"\\bdata\\s+engineer(s|ing)?\\b|\\bengineer\\b.{0,12}\\bdata\\b")
    &&!contains(title,"\\b(senior|sr|principal|lead|manager|director|staff|architect)\\b")
    &&contains(location,"\\b(india|hyderabad|bengaluru|bangalore|delhi|gurgaon|gurugram|chennai|pune|mumbai|noida|kochi|kolkata|ahmedabad)\\b");
 }
 static int score(String title,String jd){
  String t=title+" "+jd;
  if(jd.trim().isEmpty()||!contains(t,"\\b(azure|adf|adls|synapse)\\b"))return 0;
  if(contains(jd,"\\b([3-9]|[1-9][0-9]+)\\+?\\s*(years?|yrs?)\\b")&&!contains(jd,"\\b[012]\\s*[-–]\\s*\\d+\\s*years?"))return 0;
  int found=0,total=0;
  for(int n=0;n<skills.length;n++)if(contains(t,"\\b"+skills[n]+"\\b")){total++;if(n<20)found++;}
  return found<3?0:100*found/total;
 }
}
