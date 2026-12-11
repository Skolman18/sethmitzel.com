"""Regression tests for the Congress Tracker pipeline. No network: every URL is served from fixtures
shaped like the real official files. Run:  python -m unittest discover -s scripts/tests -v
"""
import json
import pathlib
import shutil
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import congress_core as cc  # noqa: E402
import congress_rolls as cr  # noqa: E402
import congress_bills as cb  # noqa: E402
import congress_people as cp  # noqa: E402
import update_congress as uc  # noqa: E402


def house_roll(roll, legis, question, result, votes, desc='', date='22-Jan-2025', time_='2:02 PM', session='1st'):
    """votes: list of (bioguide, name, party, state, cast)."""
    tally = {}
    for _, _, p, _, c in votes:
        t = tally.setdefault(p, {'Y': 0, 'N': 0, 'P': 0, 'V': 0})
        t[{'Yea': 'Y', 'Aye': 'Y', 'Nay': 'N', 'No': 'N', 'Present': 'P'}.get(c, 'V')] += 1
    pname = {'R': 'Republican', 'D': 'Democratic', 'I': 'Independent'}
    parts = ''.join(f"<totals-by-party><party>{pname[p]}</party><yea-total>{t['Y']}</yea-total><nay-total>{t['N']}</nay-total>"
                    f"<present-total>{t['P']}</present-total><not-voting-total>{t['V']}</not-voting-total></totals-by-party>"
                    for p, t in tally.items())
    tot = {k: sum(t[k] for t in tally.values()) for k in 'YNPV'}
    recs = ''.join(f'<recorded-vote><legislator name-id="{b}" sort-field="{n}" unaccented-name="{n}" party="{p}" state="{s}" '
                   f'role="legislator">{n}</legislator><vote>{c}</vote></recorded-vote>' for b, n, p, s, c in votes)
    return (f'<?xml version="1.0"?><rollcall-vote><vote-metadata><majority>R</majority><congress>119</congress>'
            f'<session>{session}</session><chamber>U.S. House of Representatives</chamber><rollcall-num>{roll}</rollcall-num>'
            f'<legis-num>{legis}</legis-num><vote-question>{question}</vote-question><vote-type>YEA-AND-NAY</vote-type>'
            f'<vote-result>{result}</vote-result><action-date>{date}</action-date><action-time time-etz="14:02">{time_}</action-time>'
            f'<vote-desc>{desc}</vote-desc><vote-totals>{parts}<totals-by-vote><yea-total>{tot["Y"]}</yea-total>'
            f'<nay-total>{tot["N"]}</nay-total><present-total>{tot["P"]}</present-total><not-voting-total>{tot["V"]}</not-voting-total>'
            f'</totals-by-vote></vote-totals></vote-metadata><vote-data>{recs}</vote-data></rollcall-vote>').encode()


HOUSE_MEMBERS = [('A000001', 'Adams', 'R', 'ND'), ('A000002', 'Baker', 'R', 'TX'),
                 ('B000001', 'Clark', 'D', 'NY'), ('B000002', 'Diaz', 'D', 'CA')]


def hv(casts):
    return [(b, n, p, s, c) for (b, n, p, s), c in zip(HOUSE_MEMBERS, casts)]


def senate_vote(num, dtype, dnum, question, result, casts, date='January 20, 2025,  03:12 PM', title=''):
    mem = [('S001', 'Ann', 'Hoe', 'R', 'ND'), ('S002', 'Bo', 'Cram', 'R', 'ND'), ('S003', 'Cy', 'Dem', 'D', 'NY')]
    ms = ''.join(f'<member><member_full>{l} ({p}-{s})</member_full><last_name>{l}</last_name><first_name>{f}</first_name>'
                 f'<party>{p}</party><state>{s}</state><vote_cast>{c}</vote_cast><lis_member_id>{lis}</lis_member_id></member>'
                 for (lis, f, l, p, s), c in zip(mem, casts))
    doc = (f'<document><document_congress>119</document_congress><document_type>{dtype}</document_type><document_number>{dnum}'
           f'</document_number><document_short_title>{title}</document_short_title></document>')
    return (f'<roll_call_vote><congress>119</congress><session>1</session><vote_number>{num}</vote_number>'
            f'<vote_date>{date}</vote_date><vote_question_text>{question} ({dtype} {dnum} )</vote_question_text>'
            f'<vote_result>{result}</vote_result>{doc}<members>{ms}</members></roll_call_vote>').encode()


MENU = (b'<vote_summary><congress>119</congress><session>1</session><votes>'
        b'<vote><vote_number>00001</vote_number><vote_date>20-Jan</vote_date><issue>S. 5</issue></vote>'
        b'<vote><vote_number>00002</vote_number><vote_date>21-Jan</vote_date><issue>PN12-5</issue></vote>'
        b'</votes></vote_summary>')


def billstatus(t, n, title, crs_html='', actions=(), laws=(), cbo=(), cosponsors=(), texts=(), sponsor=('A000001', 'R', 'ND')):
    acts = ''.join(f'<item><actionDate>{d}</actionDate><text>{x}</text><type>{ty}</type><actionCode>1</actionCode>'
                   f'<sourceSystem><code>9</code><name>{src}</name></sourceSystem></item>' for d, x, ty, src in actions)
    lw = ''.join(f'<item><type>Public Law</type><number>{x}</number></item>' for x in laws)
    cb_ = ''.join(f'<item><pubDate>{d}T00:00:00Z</pubDate><title>{x}</title><url>{u}</url><description>Cost estimate</description></item>'
                  for d, x, u in cbo)
    cos = ''.join(f'<item><bioguideId>{b}</bioguideId><fullName>{nm}</fullName><party>{p}</party><state>{s}</state>'
                  f'<isOriginalCosponsor>{o}</isOriginalCosponsor><sponsorshipDate>2025-01-06</sponsorshipDate></item>'
                  for b, nm, p, s, o in cosponsors)
    tv = ''.join(f'<item><type>{ty}</type><date>{d}</date><formats><item><url>https://www.govinfo.gov/content/pkg/'
                 f'BILLS-119{t}{n}{code}/xml/BILLS-119{t}{n}{code}.xml</url></item></formats></item>' for ty, d, code in texts)
    summ = (f'<summaries><summary><versionCode>00</versionCode><actionDate>2025-01-06</actionDate><actionDesc>Introduced in House'
            f'</actionDesc><updateDate>2025-01-10T00:00:00Z</updateDate><text><![CDATA[{crs_html}]]></text></summary></summaries>'
            if crs_html else '')
    return (f'<?xml version="1.0"?><billStatus><version>3.0.0</version><bill><number>{n}</number><type>{t.upper()}</type>'
            f'<introducedDate>2025-01-06</introducedDate><originChamber>{"House" if t.startswith("h") else "Senate"}</originChamber>'
            f'<updateDateIncludingText>2025-02-01T00:00:00Z</updateDateIncludingText>'
            f'<committees><item><systemCode>hsju00</systemCode><name>Judiciary Committee</name><chamber>House</chamber>'
            f'<activities><item><name>Referred to</name><date>2025-01-06T15:00:00Z</date></item></activities></item></committees>'
            f'<actions>{acts}</actions>'
            f'<sponsors><item><bioguideId>{sponsor[0]}</bioguideId><fullName>Rep. Adams, Ann [R-ND-AL]</fullName>'
            f'<party>{sponsor[1]}</party><state>{sponsor[2]}</state></item></sponsors><cosponsors>{cos}</cosponsors>'
            f'<laws>{lw}</laws><cboCostEstimates>{cb_}</cboCostEstimates>'
            f'<policyArea><name>Immigration</name></policyArea><subjects><legislativeSubjects><item><name>Detention of persons'
            f'</name></item></legislativeSubjects></subjects>{summ}<title>{title}</title><titles><item><titleType>Official Title as '
            f'Introduced</titleType><title>To do the thing in {title}.</title></item></titles>'
            f'<textVersions>{tv}</textVersions><latestAction><actionDate>2025-01-29</actionDate><text>Latest.</text></latestAction>'
            f'</bill></billStatus>').encode()


LEGIS = [
    {'id': {'bioguide': 'A000001'}, 'name': {'first': 'Ann', 'last': 'Adams', 'official_full': 'Ann Adams'},
     'terms': [{'type': 'rep', 'start': '2021-01-03', 'end': '2027-01-03', 'state': 'ND', 'district': 0,
                'party': 'Republican', 'url': 'https://adams.house.gov', 'phone': '202-225-0000'}]},
    {'id': {'bioguide': 'A000002'}, 'name': {'first': 'Bob', 'last': 'Baker'},
     'terms': [{'type': 'rep', 'start': '2025-01-03', 'end': '2027-01-03', 'state': 'TX', 'district': 2, 'party': 'Republican'}]},
    {'id': {'bioguide': 'B000001'}, 'name': {'first': 'Cal', 'last': 'Clark'},
     'terms': [{'type': 'rep', 'start': '2019-01-03', 'end': '2027-01-03', 'state': 'NY', 'district': 12, 'party': 'Democrat'}]},
    {'id': {'bioguide': 'B000002'}, 'name': {'first': 'Dee', 'last': 'Diaz'},
     'terms': [{'type': 'rep', 'start': '2023-01-03', 'end': '2027-01-03', 'state': 'CA', 'district': 7, 'party': 'Democrat'}]},
    {'id': {'bioguide': 'H000001', 'lis': 'S001'}, 'name': {'first': 'Ann', 'last': 'Hoe', 'official_full': 'Ann Hoe'},
     'terms': [{'type': 'sen', 'start': '2023-01-03', 'end': '2029-01-03', 'state': 'ND', 'party': 'Republican'}]},
    {'id': {'bioguide': 'C000001', 'lis': 'S002'}, 'name': {'first': 'Bo', 'last': 'Cram'},
     'terms': [{'type': 'sen', 'start': '2019-01-03', 'end': '2031-01-03', 'state': 'ND', 'party': 'Republican'}]},
]
ZIPFILE = ('OID_CD11920_20|GEOID_CD11920_20|NAMELSAD_CD11920_20|AREALAND_CD11920_20|AREAWATER_CD11920_20|MTFCC_CD11920_20|'
           'OID_ZCTA5_20|GEOID_ZCTA5_20|AREALAND_ZCTA5_20|AREAWATER_ZCTA5_20|AREALAND_PART|AREAWATER_PART\n'
           '1|3800|At Large|1|0|G5200|2|58501|100|0|100|0\n'
           '1|3612|District 12|1|0|G5200|3|10001|100|0|70|0\n'
           '1|3610|District 10|1|0|G5200|3|10001|100|0|30|0\n').encode()


class FakeNet:
    def __init__(self, extra=None):
        self.routes = {
            'clerk.house.gov/evs/2025/roll001.xml': house_roll(1, '', 'Election of the Speaker', '', hv(['Johnson', 'Johnson', 'Jeffries', 'Jeffries'])),
            'clerk.house.gov/evs/2025/roll002.xml': house_roll(2, 'H R 30', 'On Passage', 'Passed', hv(['Yea', 'Nay', 'Yea', 'Not Voting']), desc='Test Act'),
            'clerk.house.gov/evs/2025/roll003.xml': house_roll(3, 'H RES 5', 'On Agreeing to the Resolution', 'Agreed to', hv(['Aye', 'Aye', 'No', 'No']),
                                                               desc='Providing for consideration of the bill (H.R. 30)'),
            'clerk.house.gov/evs/2025/roll004.xml': house_roll(4, 'S 5', 'On Passage', 'Passed', hv(['Yea', 'Yea', 'Yea', 'Nay'])),
            'vote_menu_119_1.xml': MENU,
            'vote_119_1_00001.xml': senate_vote(1, 'S.', '5', 'On Passage of the Bill', 'Bill Passed', ['Yea', 'Yea', 'Nay'], title='Laken Riley Act'),
            'vote_119_1_00002.xml': senate_vote(2, 'PN', '12', 'On the Nomination', 'Confirmed', ['Yea', 'Yea', 'Nay'], title='Nominee'),
            'BILLSTATUS-119hr30.xml': billstatus('hr', 30, 'Test Act', '<p><strong>Test Act</strong></p><p>This bill requires DHS to do one thing. It also does another thing.</p><p>The bill also requires a report.</p>',
                                                 actions=[('2025-01-06', 'Introduced in House', 'IntroReferral', 'House floor actions'),
                                                          ('2025-01-06', 'Referred to the House Committee on the Judiciary.', 'IntroReferral', 'House floor actions'),
                                                          ('2025-01-22', 'Passed/agreed to in House: On passage Passed by the Yeas and Nays: 2 - 1.', 'Floor', 'Library of Congress'),
                                                          ('2025-01-22', 'Passed/agreed to in House: On passage Passed by the Yeas and Nays: 2 - 1.', 'Floor', 'House floor actions'),
                                                          ('2025-01-22', 'Amendment (A001) offered by Ms. Clark. Amendment agreed to by voice vote.', 'Floor', 'House floor actions')],
                                                 cbo=[('2025-01-20', 'H.R. 30, Test Act', 'https://www.cbo.gov/publication/1')],
                                                 cosponsors=[('B000001', 'Rep. Clark', 'D', 'NY', 'True'), ('A000002', 'Rep. Baker', 'R', 'TX', 'False')],
                                                 texts=[('Introduced in House', '2025-01-06T05:00:00Z', 'ih'), ('Engrossed in House', '2025-01-23T05:00:00Z', 'eh')]),
            'BILLSTATUS-119s5.xml': billstatus('s', 5, 'Laken Riley Act', '<p><b>Laken Riley Act</b></p><p>This bill requires detention.</p>',
                                               actions=[('2025-01-06', 'Introduced in Senate', 'IntroReferral', 'Senate'),
                                                        ('2025-01-20', 'Passed/agreed to in Senate: Passed Senate without amendment by Yea-Nay Vote. 64 - 35.', 'Floor', 'Senate'),
                                                        ('2025-01-22', 'Passed/agreed to in House: On passage Passed.', 'Floor', 'House floor actions'),
                                                        ('2025-01-29', 'Signed by President.', 'President', 'Library of Congress'),
                                                        ('2025-01-29', 'Became Public Law No: 119-1.', 'BecameLaw', 'Library of Congress')],
                                               laws=['119-1']),
            'BILLSTATUS-119hres5.xml': billstatus('hres', 5, 'Providing for consideration of the bill (H.R. 30)'),
            'legislators-current.json': json.dumps(LEGIS).encode(),
            'legislators-historical.json': b'[]',
            'committees-current.json': json.dumps([{'type': 'house', 'name': 'House Committee on the Judiciary', 'thomas_id': 'HSJU',
                                                    'subcommittees': [{'name': 'Immigration', 'thomas_id': '01'}]}]).encode(),
            'committee-membership-current.json': json.dumps({'HSJU': [{'name': 'Ann Adams', 'party': 'majority', 'rank': 1, 'title': 'Chair', 'bioguide': 'A000001'}],
                                                             'HSJU01': [{'name': 'Ann Adams', 'party': 'majority', 'rank': 2, 'bioguide': 'A000001'}]}).encode(),
            'tab20_cd11920_zcta520_natl.txt': ZIPFILE,
            'bulkdata/json/BILLSTATUS/119/hr': json.dumps({'files': [{'name': f'BILLSTATUS-119hr{i}.xml'} for i in (1, 2, 30)]}).encode(),
            'bulkdata/json/BILLSTATUS/119/s': json.dumps({'files': [{'name': 'BILLSTATUS-119s5.xml'}]}).encode(),
        }
        self.routes.update(extra or {})
        self.calls = []

    def __call__(self, url, *, tries=3, accept='*/*'):
        self.calls.append(url)
        for k, v in self.routes.items():
            if url.endswith(k) or k in url and k.startswith('bulkdata') and url.rstrip('/').endswith(k):
                return v
        return None


class PipelineTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = pathlib.Path(tempfile.mkdtemp())
        cls.net = FakeNet()
        for mod in (cc, cr, cb, cp):
            mod.fetch = cls.net
        for mod in (cr, cb):
            mod.time.sleep = lambda s: None
        cc.time.sleep = lambda s: None
        uc.ROOT, uc.CONG = cls.tmp, cls.tmp / 'congress'
        (cls.tmp / 'congress' / 'bill').mkdir(parents=True)
        # an existing hand-written plain summary must survive while the CRS text is unchanged
        crs_sum = 'This bill requires DHS to do one thing. It also does another thing.'
        (cls.tmp / 'congress' / 'bill' / 'hr30.json').write_text(json.dumps(
            {'plainSummary': 'Makes DHS do one thing.', 'plainWho': 'DHS.', 'plainSourceHash': cc.plain_hash(crs_sum)}))
        (cls.tmp / 'congress' / 'plain.json').write_text(json.dumps({'s5': 'Requires detention.'}))
        import os
        os.environ['CONGRESS'] = '119'
        os.environ.pop('ARCHIVE_CONGRESSES', None)
        uc.main()
        cls.c = cls.tmp / 'congress'

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def j(self, rel):
        return json.loads((self.c / rel).read_text())

    def test_index_has_voted_bills_only(self):
        ids = {b['id'] for b in self.j('index.json')['bills']}
        self.assertEqual(ids, {'hr30', 'hres5', 's5'})

    def test_status_from_official_actions(self):
        s5 = self.j('bill/s5.json')
        self.assertEqual(s5['status'], 'Became Law')
        self.assertEqual(s5['steps']['enacted'], '2025-01-29')
        self.assertEqual(self.j('bill/hr30.json')['status'], 'Passed House')

    def test_plain_summary_carried_over(self):
        hr30 = self.j('bill/hr30.json')
        self.assertEqual(hr30['plainSummary'], 'Makes DHS do one thing.')
        self.assertEqual(self.j('bill/s5.json')['plain'], 'Requires detention.')

    def test_bill_detail(self):
        d = self.j('bill/hr30.json')['detail']
        self.assertEqual(len([a for a in d['actions'] if 'Passed/agreed' in a['text']]), 1, 'duplicate actions are merged')
        self.assertEqual(d['cbo'][0]['url'], 'https://www.cbo.gov/publication/1')
        self.assertEqual(d['cosponsorParty'], {'D': 1, 'R': 1})
        self.assertEqual(d['cosponsorsOriginal'], 1)
        self.assertEqual(d['textVersions'][-1]['pdf'], 'https://www.govinfo.gov/content/pkg/BILLS-119hr30eh/pdf/BILLS-119hr30eh.pdf')
        self.assertEqual(d['committees'][0]['name'], 'Judiciary Committee')

    def test_stale_summary_flag(self):
        st = self.j('bill/hr30.json')['summaryStale']
        self.assertEqual(st['latestText'], 'Engrossed in House')

    def test_votes_and_party_math(self):
        v = self.j('vote/h2025-2.json')
        self.assertEqual(v['R'], [1, 1])
        self.assertEqual(v['D'], [1, 0])
        self.assertEqual(v['total']['notVoting'], 1)
        members = self.j('members.json')['members']
        casts = {members[i]['id']: c for i, c in enumerate(v['casts'])}
        self.assertEqual(casts['A000002'], 'N')
        self.assertEqual(casts['B000002'], 'V')
        self.assertEqual(casts['H000001'], '-', 'senators did not vote in a House roll call')

    def test_crossers(self):
        v = self.j('vote/h2025-4.json')  # R: Y,Y  D: Y,N -> D majority tied -> no crossers counted
        self.assertEqual(v['cross'].get('R'), 0)
        v3 = self.j('vote/h2025-3.json')
        self.assertEqual(v3['cross'], {'R': 0, 'D': 0})

    def test_every_roll_call_kept(self):
        vs = self.j('votes.json')['votes']
        kinds = {v['id']: v['kind'] for v in vs}
        self.assertEqual(kinds['h2025-1'], 'Election of the Speaker')
        self.assertEqual(kinds['s119-1-2'], 'Nomination')
        self.assertEqual(len(vs), 6)

    def test_senate_members_mapped_to_bioguide(self):
        m = {x['id']: x for x in self.j('members.json')['members']}
        self.assertIn('H000001', m)
        self.assertEqual(m['H000001']['chamber'], 'Senate')
        self.assertEqual(m['A000001']['district'], 0)
        self.assertEqual(m['A000001']['since'], '2021')

    def test_member_file(self):
        m = self.j('member/A000001.json')
        self.assertEqual(m['committees'][0]['title'], 'Chair')
        self.assertEqual([s['id'] for s in m['sponsored']], ['hr30', 'hres5', 's5'][:len(m['sponsored'])])
        self.assertEqual(len(m['casts']), self.j('votes.json')['count'])
        self.assertEqual(m['contact']['phone'], '202-225-0000')
        self.assertEqual(m['withParty'], 100.0)

    def test_zip_split_district(self):
        z = self.j('zip/100.json')['10001']
        self.assertEqual(z[0][:2], ['NY', 12])
        self.assertAlmostEqual(z[0][2], 0.7)
        self.assertEqual(self.j('zip/585.json')['58501'], [['ND', 0, 1.0]])

    def test_meta_and_congresses(self):
        meta = self.j('meta.json')
        self.assertTrue(meta['ok'])
        self.assertIsNotNone(meta['lastSuccess'])
        self.assertEqual(self.j('congresses.json')['congresses'][0]['congress'], 119)
        self.assertEqual(self.j('introduced.json')['counts']['hr'], 3)

    def test_rerun_is_idempotent(self):
        before = {p: p.read_text() for p in (self.c / 'raw').glob('*.jsonl')}
        uc.main()
        after = {p: p.read_text() for p in (self.c / 'raw').glob('*.jsonl')}
        self.assertEqual(before, after, 'raw roll calls are append-only and never duplicated')
        self.assertEqual(self.j('bill/hr30.json')['plainSummary'], 'Makes DHS do one thing.')


class UnitTests(unittest.TestCase):
    def test_reprints_do_not_make_summary_stale(self):
        crs = {'version': 'Passed House', 'versionDate': '2025-03-01'}
        texts = [{'type': 'Referred in Senate', 'date': '2025-03-10', 'package': 'BILLS-119hr5rfs'},
                 {'type': 'Enrolled Bill', 'date': '2025-04-01', 'package': 'BILLS-119hr5enr'}]
        self.assertIsNone(cb.summary_staleness(crs, texts))
        texts.append({'type': 'Engrossed Amendment Senate', 'date': '2025-03-20', 'package': 'BILLS-119hr5eas'})
        self.assertEqual(cb.summary_staleness(crs, texts)['latestText'], 'Engrossed Amendment Senate')
        passed_unchanged = [{'date': '2025-03-15', 'text': 'Passed Senate without amendment by Unanimous Consent.'}]
        self.assertIsNone(cb.summary_staleness(crs, texts, passed_unchanged))
        amended = [{'date': '2025-03-15', 'text': 'Passed Senate with an amendment by Unanimous Consent.'}]
        self.assertEqual(cb.summary_staleness(crs, texts, amended)['latestText'], 'Engrossed Amendment Senate')

    def test_one_blocked_senate_vote_does_not_stop_the_rest(self):
        menu = (b'<vote_summary><votes>' + b''.join(f'<vote><vote_number>{i:05d}</vote_number></vote>'.encode() for i in (1, 2, 3))
                + b'</votes></vote_summary>')
        def net(url, tries=3, accept='*/*'):
            if 'vote_menu' in url:
                return menu
            if url.endswith('00002.xml'):
                raise RuntimeError('HTTP Error 403: Forbidden')
            n = int(url[-9:-4])
            return senate_vote(n, 'S.', '5', 'On Passage of the Bill', 'Bill Passed', ['Yea', 'Yea', 'Nay'])
        old = cr.fetch
        cr.fetch, cr.time.sleep = net, (lambda s: None)
        try:
            tmp = pathlib.Path(tempfile.mkdtemp())
            store, fails = cr.RawStore(tmp), {}
            class L:
                def warn(self, *a): pass
                def error(self, *a): pass
            last = cr.sync_senate(store, 119, 1, 0, {}, L(), fails)
            self.assertEqual(last, 3)
            self.assertTrue(store.has('s119-1-1') and store.has('s119-1-3'))
            self.assertEqual(fails, {'s119-1-2': 1})
            cr.fetch = lambda url, tries=3, accept='*/*': menu if 'vote_menu' in url else senate_vote(2, 'S.', '5', 'On Passage of the Bill', 'Bill Passed', ['Yea', 'Yea', 'Nay'])
            cr.sync_senate(store, 119, 1, 3, {}, L(), fails)
            self.assertTrue(store.has('s119-1-2'), 'failed vote is retried on the next run')
            self.assertEqual(fails, {})
            shutil.rmtree(tmp, ignore_errors=True)
        finally:
            cr.fetch = old

    def test_bill_ids(self):
        self.assertEqual(cc.parse_bill_id('H CON RES 14'), ('hconres', 14))
        self.assertEqual(cc.parse_bill_id('S.J.Res. 11'), ('sjres', 11))
        self.assertIsNone(cc.parse_bill_id('PN12-5'))
        self.assertIsNone(cc.parse_bill_id('S.Amdt. 23'))

    def test_final_vote_rules(self):
        self.assertTrue(cc.is_final_vote('On Passage'))
        self.assertTrue(cc.is_final_vote('On Motion to Suspend the Rules and Pass, as Amended'))
        self.assertFalse(cc.is_final_vote('On the Cloture Motion'))
        self.assertFalse(cc.is_final_vote('On the Amendment'))
        self.assertTrue(cc.is_final_vote('On the Motion to Concur in the House Amendment'))

    def test_cast_codes(self):
        self.assertEqual([cr.cast_code(x) for x in ('Yea', 'Aye', 'No', 'Not Voting', 'Present', 'Jeffries')],
                         ['Y', 'Y', 'N', 'V', 'P', 'O'])

    def test_official_status(self):
        self.assertEqual(cb.official_status('hr', 'Passed House', {'passedSenate': 'x'}, []), 'Passed Congress')
        self.assertEqual(cb.official_status('hres', 'Pending', {'passedHouse': 'x'}, []), 'Adopted')
        self.assertEqual(cb.official_status('s', 'Passed Senate', {'vetoed': 'x'}, []), 'Vetoed')


if __name__ == '__main__':
    unittest.main()
