package app.hirepilot.personal;
public final class RulesTest {
 public static void main(String[] args){
  assert Rules.eligible("Azure Data Engineer","Hyderabad",10000);
  assert !Rules.eligible("Azure Data Engineer","Hyderabad",86400001);
  assert !Rules.eligible("Senior Data Engineer","Hyderabad",10000);
  assert !Rules.eligible("Database Engineer","India",10000);
  assert !Rules.eligible("Data Engineer","London",10000);
  assert Rules.score("Azure Data Engineer","SQL, Python, 0–2 years")>=70;
  assert Rules.score("Azure Data Engineer","SQL, Python, 4+ years")==0;
  assert Rules.score("Azure Data Engineer","SQL, Python, Airflow, dbt, Snowflake")<70;
  assert Rules.score("Azure Data Engineer","")==0;
  System.out.println("9 mobile checks passed");
 }
}
