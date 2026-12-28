"""Export the browser-safe R03 reference and validated simulation adapter.

The source SQLite stays in the project. Estimates, raw candidate records and
individual sales/region catalog samples remain research inputs, not game state.
Run: python scripts/import-industry-r03.py
"""
from pathlib import Path
import hashlib
import json
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data' / 'industry' / 'R03'
SOURCE = DATA / 'industry_R03.sqlite'
OUT = ROOT / 'src' / 'content' / 'industry-reference.json'


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def export():
    with sqlite3.connect(f'{SOURCE.as_uri()}?mode=ro', uri=True) as db:
        db.row_factory = sqlite3.Row
        assert db.execute('pragma integrity_check').fetchone()[0] == 'ok'

        def rows(sql):
            return [dict(row) for row in db.execute(sql)]

        def keyed(table):
            return rows(f'SELECT * FROM {table} ORDER BY id')

        sources = keyed('sources')
        source_ids = {r['id'] for r in sources}
        crosswalk = rows('SELECT * FROM opening_crosswalk ORDER BY kind,local_id')
        links = {(r['kind'], r['local_id']): r['history_id'] for r in crosswalk}
        entities = keyed('history_entities')
        for entity in entities:
            entity['sources'] = json.loads(entity.pop('sources_json'))
            entity['payload'] = json.loads(entity['payload'])
            assert set(entity['sources']) <= source_ids
        entity_by_id = {r['id']: r for r in entities}
        assert all(r['history_id'] in entity_by_id for r in crosswalk)

        def opening(table, kind):
            records = keyed(table)
            for record in records:
                record['historyId'] = links.get((kind, record['id']))
                record['ref'] = record['historyId'] or f'r03_{kind}_{record["id"]}'
                record['sources'] = record.pop('refs').split()
                assert set(record['sources']) <= source_ids
            return records

        firms = opening('opening_firms', 'firms')
        systems = opening('opening_systems', 'systems')
        tech = opening('opening_tech', 'tech_example')
        works = rows('SELECT * FROM opening_works ORDER BY title,system,party,date_ref,evidence')
        for work in works:
            key = '|'.join(str(work[k]) for k in ('title','system','party'))
            work['ref'] = 'r03_work_' + hashlib.sha256(key.encode()).hexdigest()[:16]
            work['historyId'] = links.get(('works',work['title']))
            work['sources'] = work.pop('refs').split()
            assert set(work['sources']) <= source_ids
        assert len({work['ref'] for work in works}) == len(works)
        evidence = rows('SELECT * FROM opening_evidence ORDER BY date_ref,label')
        events = rows('SELECT * FROM events_1980 ORDER BY date_ref,label')
        for record in evidence + events:
            record['sources'] = record.pop('refs').split()
            assert set(record['sources']) <= source_ids

        platform_map=rows('SELECT * FROM platform_map ORDER BY source_code')
        assert all(r['history_id'] in entity_by_id for r in platform_map)
        observations = keyed('observations')
        for obs in observations:
            obs['sources'] = json.loads(obs.pop('sources_json'))
            assert obs['subject'] in entity_by_id
            assert set(obs['sources']) <= source_ids
        annual = rows("SELECT * FROM annual_evidence WHERE disposition IN ('参考','背景') ORDER BY year,id")
        for row in annual:
            row['urls'] = json.loads(row.pop('urls_json'))
        # Retrospective sample aggregates retain their independent grouping and
        # source status; they are available for research, never seeded as cash.
        cohorts = rows('SELECT * FROM cohort_reference ORDER BY dimension,label,release_year')
        counts = {table: db.execute(f'SELECT count(*) FROM {table}').fetchone()[0]
                  for table in ('history_entities','observations','annual_evidence','opening_firms','opening_systems','opening_works','opening_tech',
                                'sales_reference','regional_catalog','cohort_reference','candidates','review_queue','sources')}

    adapter = read_json(DATA / 'adapter.json')
    platforms = {r['id'] for r in read_json(ROOT/'src/content/platforms.json')}
    genres = {r['id'] for r in read_json(ROOT/'src/content/genres.json')}
    cities = {r['id'] for r in read_json(ROOT/'src/content/cities.json')}
    firm_by_id = {r['id']:r for r in firms}
    system_by_id = {r['id']:r for r in systems}
    company_specs = []
    local_company = {}
    for spec in adapter['openingCompanies']:
        firm = firm_by_id[spec['firm']]
        ref = firm['ref']
        runtime_id = 'hist_' + ref
        local_company[spec['firm']] = runtime_id
        company_specs.append(dict(id=runtime_id,name=spec['alias'],persona=spec['persona'],cityId=spec['cityId'],entryYear=spec['entryYear'],industryRef=ref,sourceRole=firm['role'],marketId='japan' if firm['region']=='日本' else 'north_america'))
    for spec in adapter['laterCompanies']:
        entity = entity_by_id[spec['ref']]
        assert entity['kind']=='companies' and spec['entryYear']>=entity['source_year']
        company_specs.append(dict(id='hist_'+spec['ref'],name=spec['alias'],persona=spec['persona'],cityId=spec['cityId'],entryYear=spec['entryYear'],industryRef=spec['ref'],sourceRole='后续经营窗口',reason=spec.get('reason'),marketId={'US':'north_america','JP':'japan','FR':'western_europe','PL':'western_europe','KR':'east_asia','CN':'east_asia'}[entity['payload']['region']]))
    assert len({r['id'] for r in company_specs})==len(company_specs)
    assert all(r['cityId'] in cities for r in company_specs)
    devices=[]
    for row in adapter['devices']:
        system=system_by_id[row['ref']]
        assert not row.get('bucket') or row['bucket'] in platforms
        devices.append(dict(ref=system['ref'],localId=system['id'],bucket=row.get('bucket'),access=row['access'],label=system['label'],fromYear=1980,fromDate='1980-01-01',region=system['region']))
    for row in adapter['laterDevices']:
        entity=entity_by_id[row['ref']]
        assert (entity['kind']=='platforms' or (entity['kind']=='technology' and entity['payload'].get('stage') in ('commercial_arcade_board','joint_development'))) and row['bucket'] in platforms
        devices.append(dict(ref=entity['id'],localId=None,bucket=row['bucket'],access='reference',label=entity['label'],fromYear=entity['source_year']+1,fromDate=entity['payload'].get('launch_date') or str(entity['source_year']+1)+'-01-01',region=entity['payload'].get('launch_region')))
    opening_games=[]
    device_map={d['localId']:d for d in devices if d['localId']}
    for spec in adapter['openingProducts']:
        matched=[w for w in works if all(w[k]==spec[k] for k in ('title','system','party'))]
        assert len(matched)==1, spec
        work=matched[0]
        assert work['evidence'] not in ('已公布','地方试销') and spec['genre'] in genres
        device=device_map[spec['system']]
        assert device['bucket'] and device['access'] in ('negotiated','software')
        opening_games.append(dict(ref=work['ref'],companyId='ai-'+local_company[spec['party']],name=spec['alias'],genre=spec['genre'],platform=device['bucket'],
                                  segment={'arcade_classic':'arcade_enthusiasts','home_console_g2':'home_players','pc_pre_ibm':'pc_gamers'}[device['bucket']],
                                  region=spec['region'],priceCents=spec['priceCents'],competitionOnly=spec.get('competitionOnly',False)))

    payload=dict(version='R03',sha256=hashlib.sha256(SOURCE.read_bytes()).hexdigest(),counts=counts,sources=sources,entities=entities,
                 opening=dict(firms=firms,systems=systems,works=works,tech=tech,evidence=evidence),crosswalk=crosswalk,events=events,
                 observations=observations,annual=annual,cohorts=cohorts,platformMap=platform_map,companySpecs=company_specs,devices=devices,openingGames=opening_games)
    OUT.write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(json.dumps(dict(version=payload['version'],counts=counts,openingCompanies=len(local_company),futureCompanies=len(company_specs)-len(local_company),
                          openingGames=len(opening_games),deviceLinks=len(devices),runtimeBytes=OUT.stat().st_size),ensure_ascii=False))


if __name__=='__main__':
    export()


