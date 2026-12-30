from ats import tailor,write_resume
import agent as a, os, tempfile, unittest
from unittest.mock import patch
class Tests(unittest.TestCase):
    def setUp(self):
        self.original=a.cv,a.config
        a.cv=a.Path('resume.example.txt').read_text(encoding='utf8')
        a.config={'answers':{'Current employer':'Example Company'}}
        self.tmp=tempfile.TemporaryDirectory()
        self.old=os.getcwd()
        os.chdir(self.tmp.name)
        self.d=a.db('test.db')
    def tearDown(self):
        a.cv,a.config=self.original
        self.d.close()
        os.chdir(self.old)
        self.tmp.cleanup()
    def test_time(self):
        self.assertEqual([a.status(t,100000) for t in (None,100001,99400,99399,13600,13599)],['TIME_UNKNOWN','TIME_UNKNOWN','FAST','BACKLOG','BACKLOG','EXPIRED'])
    def test_requisitions(self):
        url='https://example.org/jobs/123456?source=one'
        self.assertEqual(a.job_key('ABC',url),a.job_key('abc','https://example.org/?gh_jid=123456'))
        self.assertNotEqual(a.job_key('ABC',url),a.job_key('xyz',url))
    def test_experience(self):
        self.assertFalse(a.senior('Data Engineer','2-4 years'))
        self.assertTrue(a.senior('Data Engineer','3+ years'))
        self.assertTrue(a.senior('Lead Data Engineer','SQL'))
    def test_noise(self):
        self.assertIsNone(a.record(self.d,'example',['Co','Software Engineer - Database','India','SQL','https://example.org',''],0))
    def test_answers(self):
        self.assertEqual(a.answer('Current employer?'),'Example Company')
        self.assertIsNone(a.answer('Visa sponsorship'))
    def test_resume(self):
        r=write_resume(a.cv,'Synapse and Airflow','test')
        self.assertNotIn('Airflow',r)
        self.assertIn('airflow',a.Path('test.txt').read_text())
        self.assertLess(r.index('Warehouse analysis'),r.index('Sales reporting'))
    def test_job(self):
        row=['Example','Azure Data Engineer','Hyderabad','sql python azure','https://example.org/job',a.iso(100000)]
        for t in (100001,100700):k=a.record(self.d,'ashby:example',row,t)
        self.assertEqual(self.d.execute('select count(*),seen,state from jobs').fetchone(),(1,100001,'BACKLOG'))
        a.report(self.d)
        self.assertTrue(a.Path('drafts',k+'.docx').exists())
    @patch.dict(os.environ,{'HP_CHAT_ID':'123','HP_BOT_TOKEN':'example'})
    @patch('agent.bot')
    def test_phone(self,bot):
        sources=['ashby:example']
        bot.return_value=[]
        self.assertEqual(a.permits(self.d,sources),[])
        nonce=self.d.execute('select nonce from grants').fetchone()[0]
        def event(uid):return [{'update_id':uid,'callback_query':{'from':{'id':uid},'message':{'chat':{'id':123}},'data':'allow:'+nonce}}]
        bot.return_value=event(122)
        self.assertEqual(a.permits(self.d,sources),[])
        bot.return_value=event(123)
        self.assertEqual(a.permits(self.d,sources),sources)
        bot.return_value=[]
        self.d.close()
        self.d=a.db('test.db')
        self.assertEqual(a.permits(self.d,sources),sources)
        self.assertEqual(sum(c.args[0]=='sendMessage' for c in bot.call_args_list),1)
if __name__=='__main__':unittest.main()
