// Coastal station chronology. Dates are years of first light at this site.
// ID, station, locality, latitude, longitude, first year, end of coastal role,
// later structure, supplementary source. Coordinates are for atlas use only.
const sources = {
  "1": "https://www.artefacts.co.za/main/Buildings/bldgframes.php?bldgid=18792",
  "2": "https://chanceht.org/lighthouse/simons-town-simonss-bay-dockyard/",
  "3": "https://ibiblio.org/lighthouse/zaf2.htm",
  "5": "https://www.sanparks.org/parks/table-mountain/explore/heritage/old-cape-point-lighthouse",
  "9": "https://www.erm.com/contentassets/5f299d6d3eeb403db567185cb9480fa7/annex-d-specialist-studies.pdf#page=96",
  "10": "https://artefacts.co.za/main/Buildings/bldgframes.php?bldgid=8832",
  "11": "https://wlol.arlhs.com/lighthouse/SAF7.html",
  "12": "https://www.sanparks.org/wp-content/uploads/2021/03/draft_basic_assessment_report.pdf#page=113"
};
const stations = [
  ["light-bird-island","Bird Island","Bird Island, Algoa Bay",-33.8415889,26.2870972,1852,null,"1873",0],
  ["light-durban-bluff","Durban Bluff","Bluff, Durban",-29.87778,31.06389,1867,1940,null,0],
  ["Q3642596","Cape Agulhas","L’Agulhas",-34.81889,20.00917,1849,null,null,12],
  ["Q13035114","Cape Columbine","Paternoster",-32.81083,17.85639,1936,null,null,0],
  ["light-cape-hangklip","Cape Hangklip","Pringle Bay",-34.3865,18.828417,1960,null,null,0],
  ["light-cape-hermes","Cape Hermes","Port St Johns",-31.635,29.55639,1903,null,"1904",0],
  ["light-cape-infanta","Cape Infanta","Cape Infanta, Breede River",-34.4718778,20.8464139,1979,null,null,0],
  ["light-cape-morgan","Cape Morgan","Morgan’s Bay",-32.70722,28.36528,1964,null,null,0],
  ["light-old-cape-point","Old Cape Point","Cape Point, Cape Peninsula",-34.3539,18.49033,1860,1919,null,5],
  ["light-cape-recife","Cape Recife","Cape Recife, Algoa Bay",-34.0288806,25.7010833,1851,null,null,0],
  ["light-cape-seal","Cape Seal","Robberg, Plettenberg Bay",-34.107667,23.4063417,1950,null,null,0],
  ["Q13035108","Cape St. Blaize","Mossel Bay",-34.1859583,22.1569833,1864,null,null,0],
  ["light-cape-st-lucia","Cape St. Lucia","Cape St Lucia",-28.515,32.4,1906,null,"1915",0],
  ["light-cape-st-martin","Cape St. Martin","St Helena Bay",-32.71472,17.9218139,1977,null,null,0],
  ["light-cape-vidal","Cape Vidal","Cape Vidal",-28.1477722,32.5529917,1985,null,null,0],
  ["light-castle-point","Castle Point","West Bank, East London",-33.029,27.915,1860,1895,null,9],
  ["light-cooper-light","Cooper Light","Brighton Beach, Durban",-29.93472,31.00417,1953,null,null,0],
  ["Q5216010","Danger Point","Gansbaai",-34.630222,19.303028,1895,null,null,0],
  ["light-dassen-island","Dassen Island","Dassen Island, Yzerfontein",-33.43167,18.08944,1893,null,null,0],
  ["light-deal-light","Deal Light","Papenkuils River, Gqeberha",-33.91556,25.61444,1973,null,null,0],
  ["light-doringbaai","Doringbaai","Doringbaai",-31.81667,18.23333,1963,null,null,0],
  ["light-port-durnford","Port Durnford","Port Durnford",-28.91667,31.925,1916,null,null,0],
  ["light-great-fish-point","Great Fish Point","Great Fish River, Port Alfred",-33.51944,27.10944,1898,null,null,0],
  ["Q3642248","Green Point (Cape Town)","Green Point, Cape Town",-33.90111,18.40056,1824,null,null,0],
  ["Q5603079","Green Point (KwaZulu-Natal)","Clansthal, KwaZulu-Natal",-30.248917,30.777472,1905,null,null,0],
  ["light-groenriviermond","Groenriviermond","Namaqua National Park",-30.86472,17.58028,1988,null,null,0],
  ["light-the-hill-donkin-reserve","The Hill (Donkin Reserve)","Donkin Reserve, Port Elizabeth / Gqeberha",-33.96239,25.62049,1861,1973,null,10],
  ["light-hondeklipbaai","Hondeklipbaai","Hondeklip Bay",-30.308528,17.271611,1936,null,"1956",0],
  ["Q13034949","Hood Point","West Bank, East London",-33.0405444,27.8986111,1895,null,null,0],
  ["light-ifafa-beach","Ifafa Beach","Ifafa Beach",-30.462972,30.652333,1980,null,null,0],
  ["light-jesser-point","Jesser Point","Sodwana Bay",-27.5448194,32.5613361,1986,null,null,0],
  ["light-m-bashe-point","M'bashe Point","Mbashe River",-32.240861,28.915,1926,null,null,0],
  ["Q6860227","Milnerton","Milnerton, Table Bay",-33.8815194,18.4884778,1960,null,null,0],
  ["Q3643727","Mouille Point","Mouille Point, Cape Town",-33.9,18.42194,1842,1908,"1865",0],
  ["Q7055577","North Head","Saldanha Bay",-33.05,17.91167,1939,null,"1969",0],
  ["light-port-edward-north-sand-bluff","Port Edward (North Sand Bluff)","Port Edward",-31.05667,30.22583,1968,null,null,0],
  ["light-port-nolloth","Port Nolloth","Port Nolloth",-29.2495444,16.8690222,1909,null,null,0],
  ["Q13035859","Port Shepstone","Port Shepstone",-30.741694,30.459167,1895,null,"≈1905",0],
  ["light-quoin-point","Quoin Point","Quoin Point, Overberg",-34.7804917,19.6402528,1955,null,"1990",0],
  ["light-richards-bay","Richards Bay","Richards Bay",-28.775083,32.128083,1979,null,null,0],
  ["light-robben-island","Robben Island","Robben Island, Table Bay",-33.8145,18.3747917,1865,null,null,0],
  ["Q3940524","Roman Rock","Simon’s Town, False Bay",-34.18167,18.46167,1861,null,null,0],
  ["Q3642870","Seal Point","Cape St Francis",-34.2124417,24.8366444,1878,null,null,0],
  ["Q7538646","Slangkop","Kommetjie",-34.14849,18.31926,1919,null,null,0],
  ["light-south-head","South Head","Saldanha Bay",-33.1054,17.9550028,1969,null,null,0],
  ["light-south-sand-bluff","South Sand Bluff","Msikaba, Wild Coast",-31.32725,29.9614194,1931,null,null,0],
  ["light-tugela","Tugela","Tugela River",-29.222167,31.504417,1972,null,null,0],
  ["Q13036249","uMhlanga Rocks","uMhlanga",-29.7282139,31.0883889,1954,null,null,0],
  ["light-ystervarkpunt","Ystervarkpunt","Still Bay district",-34.39056,21.71806,1964,null,null,0],
  ["light-new-cape-point","New Cape Point","Diaz Point, Cape Peninsula",-34.35718,18.4969,1919,null,null,11],
  ["light-stompneuspunt","Stompneuspunt","Shelley Point, St Helena Bay",-32.70412,17.98133,1901,null,"1934",1],
  ["light-simon-s-town-dockyard","Simon’s Town Dockyard","Simon’s Town, False Bay",-34.18727,18.44069,1910,null,null,2],
  ["light-nahoon-point","Nahoon Point","Nahoon Point, East London",-32.9982,27.9451,1956,null,null,3]
];

export function addLights(geo) {
 const index = new Map(geo.features.map(f=>[f.properties.qid,f]));
 for(const [qid,title,place,lat,lng,year,end,later,source] of stations){
   let f = index.get(qid);
   if(!f){ f={type:'Feature',properties:{}}; geo.features.push(f); }
   f.geometry={type:'Point',coordinates:[lng,lat]};
   const p=f.properties;
   Object.assign(p,{qid,kind:'lighthouse',cat:'infrastructure',sort:-9,year,
     name:p.name || title+' Lighthouse', name_af:p.name_af || title+'-vuurtoring',
     coast:true,place,end,later,reference:sources[source]});
 }
}
export function lightHistory(p,af){
 const lines=[p.place, (af?'Eerste kuslig':'First coastal light')+' · '+p.year];
 if(p.later)lines.push((af?'Latere toring':'Later tower')+' · '+p.later);
 if(p.end)lines.push((af?'Einde van kusligdiens':'Coastal service ended')+' · '+p.end);
 if(p.qid==='light-castle-point')lines.push(af?'Benaderde ligging. Ná 1895 het dit as ’n rooi hawelig gedien.':'Approximate location. It served as a red harbour light after 1895.');
 if(p.qid==='Q3642596')lines.push(af?'Die oorspronklike toring is in 1988 weer in gebruik geneem.':'The original tower returned to service in 1988.');
 if(p.qid==='light-old-cape-point')lines.push(af?'Mis het die hoë lig versluier. Die nuwe lig is laer teen die krans gebou.':'Mist often obscured the high light. Its replacement stands lower on the cliff.');
 if(p.qid==='light-the-hill-donkin-reserve')lines.push(af?'Deal Light het die volgende dag oorgeneem.':'Deal Light took over the following day.');
 return lines;
}
