import { infoClose } from './info-close.js';
// A full-screen 3D model viewer for replicas (owner, 8 Dec 2026: "Monuments need accurate 3D replicas installed
// when clicking on the Voortrekker monument"). Orbit, zoom, pan, reset, front and aerial views, full screen, the
// grounds on or off, a cut-away section of the interior, the sunbeam of 16 December, and numbered features with
// their sources. Nothing moves by itself (D19): the camera only moves when the viewer drags, scrolls or presses.

import { buildViewerModel } from './replicas.js?v=vm1';

const VIEWERS = {
 'site-vegkop-monument':{title:'Vegkop Monument · 1984',title_af:'Vegkop-monument · 1984',exteriorOnly:true,cleanModel:true,
    note:'Reconstructed from photographs. Dimensions, bronze patina and relief panels are interpreted. The separate museum building is outside this model.',
    note_af:'Uit foto’s gerekonstrueer. Afmetings, bronspatina en reliëfpanele is vertolk. Die afsonderlike museumgebou val buite hierdie model.',
    sources:[['Vegkop · Fig. 5.14–15','https://epub.ub.uni-muenchen.de/75609/1/10.1515_9783110668797.pdf#page=111'],['SAHRIS · Vegkop','https://sahris-bucket.s3.af-south-1.amazonaws.com/web%20folders/live%20site/media/heritage-reports/docs/2023-10/AIA_Cemetery_Vegkop_Van_Ryneveld_K_May09_0.pdf?VersionId=x7wobvL76IInLoTOxsKhL_1kWo3VC9XH#page=26']],hotspots:[]},
 'Q7538646': { title: 'Slangkop Lighthouse · 1919', title_af: 'Slangkop-vuurtoring · 1919', cleanModel: true, beamLabel: 'Light on', beamLabel_af: 'Lig aan',
   note: 'Reconstruction in the atlas style: the 33 m cast-iron tower of 272 plates (17 tiers of 16), the 139-step spiral stair with five landings and the first-order optic follow the published figures; other dimensions are photographic estimates and the grounds are interpretive. Cut away shows the stair; Light on shows the four beams.',
   note_af: 'Rekonstruksie in die atlasstyl: die gietystertoring van 33 m uit 272 plate (17 lae van 16), die wenteltrap van 139 trappe met vyf rusplekke en die eersteordelens volg die gepubliseerde syfers; ander afmetings is uit foto’s beraam en die terrein is vertolk. Sny oop toon die trap; Lig aan toon die vier ligbundels.',
   sources: [['Kommetjie · KRRA', 'https://www.kommetjie.org/slankop-lighthouse'], ['Chance Heritage Trust', 'https://chanceht.org/lighthouse/slangkoppunt-slangkop-point/'], ['Lighthouses South Africa · Slangkop Point', 'https://lighthousessouthafrica.com/uploads/1/3/7/1/137110215/slangkop_point_lighthouse.pdf'], ['Transnet · LNS', 'https://publishedetenders.blob.core.windows.net/publishedetenderscontainer/81539/RFP%20Advert%20%20Lighthouses.pdf']], hotspots: [] },
 'site-slagtersnek-monument':{title:'Slagtersnek Monument',title_af:'Slagtersnek-monument',exteriorOnly:true,cleanModel:true,note:'Photo-based reconstruction; estimated dimensions and fence layout.',note_af:'Foto-gebaseerde rekonstruksie; benaderde afmetings en heininguitleg.',sources:[['Karoo Heartland','https://www.karooheartland.com/listings/slagtersnek-monument/']],hotspots:[]},
  'site-paardekraal-monument': {title:'Paardekraal Monument',title_af:'Paardekraal-monument',exteriorOnly:true,cleanModel:true,note:'Photo-based reconstruction scaled to 18.29 m. The cairn, inscriptions, grounds and other dimensions are interpretive.',note_af:'Foto-gebaseerde rekonstruksie op 18,29 m. Die klipstapel, inskripsies, terrein en ander afmetings is vertolk.',sources:[['Paardekraal Monument','https://www.sahistory.org.za/place/paardekraal-monument-market-street-krugersdorp']],hotspots:[]},
  'site-vrouemonument': {
    title: 'National Women\'s Monument · 1913', title_af: 'Nasionale Vrouemonument · 1913', exteriorOnly: true,
    note: 'Reconstructed from 15 photographs supplied by the atlas owner. The height (36.5 m), the stone and the inscriptions are published or copied from the stone; every other dimension is measured from the photographs. The bronze figures and reliefs are modelled impressions, the north-facing stair is approximate and the grounds are simplified.',
    note_af: 'Uit 15 foto\'s gerekonstrueer wat die atlas se eienaar verskaf het. Die hoogte (36,5 m), die klip en die inskripsies is gepubliseer of van die klip oorgeskryf; elke ander afmeting is uit die foto\'s gemeet. Die bronsfigure en reliëfs is gemodelleerde indrukke, die noordwaartse trap is benaderd en die terrein is vereenvoudig.',
    sources: [['Vrouemonument · History', 'https://vrouemonument.co.za/index.php/en/history'], ['Wikipedia · National Women\'s Monument', 'https://en.wikipedia.org/wiki/National_Women%27s_Monument'], ['SAHRIS · 2926AA23', 'https://sahris.org.za/node/40875']],
    hotspots: [
      { id: 'needle', p: [0, 22, -1.85], t: 'The needle', t_af: 'Die naald', d: '36.5 m of Kroonstad sandstone. The coursing, the small setback above the plinth and the dark tip follow the photographs.', d_af: '36,5 m Kroonstadse sandsteen. Die steenlae, die klein terugsprong bo die voetstuk en die donker punt volg die foto\'s.' },
      { id: 'group', p: [0, 9.3, -3.3], t: 'Bronze group by Anton van Wouw', t_af: 'Bronsgroep deur Anton van Wouw', d: 'Two grieving women and a dying child, based on a scene Emily Hobhouse saw at the Springfontein camp on 15 May 1901. Modelled from the photographs as an impression, not a copy of the casting.', d_af: 'Twee treurende vroue en \'n sterwende kind, gebaseer op \'n toneel wat Emily Hobhouse op 15 Mei 1901 in die Springfontein-kamp gesien het. Uit die foto\'s as \'n indruk gemodelleer, nie \'n kopie van die gietwerk nie.' },
      { id: 'inscription', p: [0, 5.7, -3.57], t: 'The inscription', t_af: 'Die inskripsie', d: '"Aan onze heldinnen en lieve kinderen – Uw wil geschiede", then the dedication to the 26 370 women and children who died in the camps and to those who died elsewhere because of the war of 1899–1902. Unveiled on 16 December 1913. Copied from the stone.', d_af: '"Aan onze heldinnen en lieve kinderen – Uw wil geschiede", daarna die toewyding aan die 26 370 vroue en kinders wat in die kampe omgekom het en aan dié wat elders weens die oorlog van 1899–1902 gesterf het. Op 16 Desember 1913 onthul. Van die klip oorgeskryf.' },
      { id: 'hobhouse', p: [0, 3.8, -3.57], t: 'Emily Hobhouse', t_af: 'Emily Hobhouse', d: 'Her ashes were placed in a recess in the needle in 1926, behind the bronze plaque "Hier rus Emily Hobhouse 27 Okt 1926". The names of the sculptor, A. van Wouw, and the architect, Frans Soff, are cut on either side.', d_af: 'Haar as is in 1926 in \'n nis in die naald geplaas, agter die bronsplaat "Hier rus Emily Hobhouse 27 Okt 1926". Die name van die beeldhouer, A. van Wouw, en die argitek, Frans Soff, is aan weerskante ingekap.' },
      { id: 'camp', p: [3.75, 4.55, -1.98], t: 'Relief: "Ik zal u niet begeven"', t_af: 'Reliëf: "Ik zal u niet begeven"', d: 'A bronze relief of a camp: tents, a child lying on the ground and women standing by, under the words "I will not fail you, I will not forsake you". The figures are an impression of the photographs.', d_af: '\'n Bronsreliëf van \'n kamp: tente, \'n kind wat op die grond lê en vroue wat staan en kyk, onder die woorde "Ik zal u niet begeven, ik zal u niet verlaten". Die figure is \'n indruk van die foto\'s.' },
      { id: 'trek', p: [-3.75, 4.55, -1.98], t: 'Relief: "Voor vryheid volk en vaderland"', t_af: 'Reliëf: "Voor vryheid volk en vaderland"', d: 'A bronze relief of women and children on the way, some carrying babies and bundles, under the words "For freedom, people and fatherland". The figures are an impression of the photographs.', d_af: '\'n Bronsreliëf van vroue en kinders op pad, sommige met babas en bondels, onder die woorde "Voor vryheid volk en vaderland". Die figure is \'n indruk van die foto\'s.' },
      { id: 'graves', p: [0, 2.6, -7], t: 'Graves', t_af: 'Grafte', d: 'President M.T. Steyn (1916), General C.R. de Wet (1922), the Rev. J.D. (Vader) Kestell (1941) and Tibbie Steyn (1955) are buried at the foot of the needle. The slabs are placed as seen from the air; no names are assigned to them here.', d_af: 'President M.T. Steyn (1916), generaal C.R. de Wet (1922), ds. J.D. (Vader) Kestell (1941) en Tibbie Steyn (1955) is aan die voet van die naald begrawe. Die blaaie is geplaas soos uit die lug gesien; geen name word hier aan hulle toegeken nie.' },
      { id: 'stair', p: [0, 1.3, -35.5], t: 'Courtyard and stair', t_af: 'Binneplein en trap', d: 'A round raised courtyard about 33 m across, reached by 13 steps between two cheek blocks; counted and measured from the photographs.', d_af: '\'n Ronde verhoogde binneplein van sowat 33 m deursnee, met 13 trappe tussen twee wangblokke; uit die foto\'s getel en gemeet.' },
      { id: 'stones', p: [4.4, .6, -60], ground: true, t: 'The camp stones', t_af: 'Die kampstene', d: '44 memorial stones for the concentration camps line the paved approach. Their order and spacing are not modelled.', d_af: '44 gedenkstene vir die konsentrasiekampe staan langs die geplaveide toegang. Hul volgorde en spasiëring is nie gemodelleer nie.' },
    ],
  },
  'site-fort-amiel': { title: 'Fort Amiel', title_af: 'Fort Amiel', exteriorOnly: true, cleanModel: true, note: 'Photo-based exterior reconstruction of the whitewashed guard building and rooftop lookout, corrugated roof, ladder and adjoining dry-stone walls. Dimensions and orientation are approximate; unseen rear details are interpreted.', note_af: 'Foto-gebaseerde buitekantrekonstruksie van die witgekalkte waggebou en uitkykplatform, sinkdak, leer en aangrensende droëklipmure. Afmetings en oriëntasie is benaderd; onsigbare agterkantbesonderhede is vertolk.', sources: [['Fort Amiel Museum', 'https://newcastle.gov.za/venues/museum/']], hotspots: [] },
  'site-danie-theron-gedenksuil': {
    title: 'Danie Theron Gedenksuil', title_af: 'Danie Theron-gedenksuil', exteriorOnly: true,
    note: 'Interpretive exterior reconstruction. Published dimensions with the folded copper ribbon, offset columns and raised lettering reconstructed from three supplied photographs. Exact metal dimensions, compass orientation and base remain approximate.',
    note_af: 'Vertolkende buitekantrekonstruksie. Gepubliseerde afmetings met die gevoude koperribbon, verspringende kolomme en verhewe letters volgens drie verskafte foto’s gerekonstrueer. Presiese metaalafmetings, kompasoriëntasie en basis bly benaderd.',
    sources: [['Architectural description', 'https://afrikanergeskiedenis.co.za/danie-theron-monument-gatsrand/'], ['Heritage Foundation', 'https://es.org.za/danie-theron-gedenksuil/'], ['Artefacts', 'https://artefacts.co.za/main/Buildings/bldgframes_mob.php?bldgid=11447']],
    hotspots: [
      { id: 'pillar', p: [0.5,10,0.7], t: 'Rectangular concrete pillar', t_af: 'Reghoekige betonsuil', d: '19.96 m tall, 1.37 × 0.76 m in plan.', d_af: '19,96 m hoog, 1,37 × 0,76 m in plan.' },
      { id: 'segments', p: [-0.5,9,-1], t: 'Fifty segments', t_af: 'Vyftig segmente', d: 'One for each year from 1900 to 1950; each is approximately 360 mm high.', d_af: 'Een vir elke jaar van 1900 tot 1950; elk is sowat 360 mm hoog.' },
      { id: 'flame', p: [0.4,22.6,0.1], t: 'Copper flame', t_af: 'Kopervlam', d: 'Extends 4.88 m above the main pillar, bringing the total to 24.84 m.', d_af: 'Styg 4,88 m bo die hoofsuil uit, wat die totaal op 24,84 m bring.' },
      { id: 'lettering', p: [0,17.3,1.07], t: 'Raised DANIE THERON lettering', t_af: 'Verhewe DANIE THERON-letters', d: 'Two rows of raised metallic capitals, reconstructed from photographs.', d_af: 'Twee rye verhewe metaalhoofletters, volgens foto’s gerekonstrueer.' },
      { id: 'curl', p: [0.4,20.5,0.3], t: 'Folded copper ribbon', t_af: 'Gevoude koperribbon', d: 'A continuous bent sheet with an open curl, projecting lower lip and flat rectangular tip.', d_af: 'Deurlopende gebuigde plaat met oop krul, uitstekende onderlip en plat reghoekige punt.' },
      { id: 'base', p: [0,0.3,2.1], ground: true, t: 'Commemorative setting', t_af: 'Herdenkingsomgewing', d: 'The monument was unveiled on 9 September 1950. The base details are simplified.', d_af: 'Die monument is op 9 September 1950 onthul. Die basisbesonderhede is vereenvoudig.' }
    ],
  },
  'site-voortrekker-monument': {
    title: 'Voortrekker Monument', title_af: 'Voortrekkermonument',
    note: 'An interpretive reconstruction, not a survey. Proportions are measured from Gerard Moerdijk\'s elevation and section of 1938 and scaled to the published 40 m height on a 40 m × 40 m base; the laager\'s radius comes from OpenStreetMap. Statues and reliefs are stand-in shapes, the frieze is shown as a pattern, and the interior is simplified.',
    note_af: '\'n Vertolkende rekonstruksie, nie \'n opmeting nie. Die verhoudings is van Gerard Moerdijk se aansig en deursnee van 1938 afgemeet en geskaal na die gepubliseerde hoogte van 40 m op \'n basis van 40 m × 40 m; die laer se radius kom van OpenStreetMap. Beelde en reliëfs is plekhouervorms, die fries word as \'n patroon gewys en die binnekant is vereenvoudig.',
    sources: [
      ['Gerard Moerdijk, Nasionale Voortrekker Monument: aansig (elevation and section), 1938', 'https://repository.up.ac.za/items/1532bc8a-f1fb-4060-a372-a8b561cfbcd8'],
      ['Gerard Moerdijk, diagonal section showing the rainwater pipes', 'https://repository.up.ac.za/items/aa4fd155-1917-4a13-a474-7eac912e929c'],
      ['Gerard Moerdijk, the dome and the stairs to it', 'https://repository.up.ac.za/items/62123bae-dc15-42dc-9374-4a7451b48d91'],
      ['Voortrekker Monument and Nature Reserve (official site)', 'https://www.vtm.org.za/'],
      ['Outline of the laager wall © OpenStreetMap contributors (ODbL)', 'https://www.openstreetmap.org/copyright'],
    ],
    hotspots: [
      { id: 'hall', p: [0, 14, 0], sec: true, t: 'Hall of Heroes', t_af: 'Heldesaal',
        d: 'The main hall, about 25 m square, on the podium at 8 m. A round opening in its floor looks down on the Cenotaph.',
        d_af: 'Die hoofsaal, sowat 25 m in die vierkant, op die podium op 8 m. \'n Ronde opening in die vloer kyk af op die Senotaaf.' },
      { id: 'frieze', p: [0, 10, 12.3], sec: true, t: 'The historical frieze', t_af: 'Die historiese fries',
        d: '92 m of marble reliefs, 2.3 m high, in 27 panels round the hall walls, telling the story of the Great Trek. Drawn here as a plain pattern, not the actual panels.',
        d_af: '92 m marmerreliëfs, 2,3 m hoog, in 27 panele rondom die saal se mure, wat die verhaal van die Groot Trek vertel. Hier as \'n eenvoudige patroon geteken, nie die werklike panele nie.' },
      { id: 'cenotaph', p: [0, 3, 0], sec: true, t: 'The Cenotaph', t_af: 'Die Senotaaf',
        d: 'In the Cenotaph Hall below the Hall of Heroes, a symbolic tomb inscribed "Ons vir jou, Suid-Afrika" (We for thee, South Africa).',
        d_af: 'In die Senotaafsaal onder die Heldesaal, \'n simboliese graf met die woorde "Ons vir jou, Suid-Afrika".' },
      { id: 'sunbeam', p: [0, 22, 0], sec: true, t: 'The sunbeam of 16 December', t_af: 'Die sonstraal van 16 Desember',
        d: 'At noon on 16 December the sun shines through an opening in the dome, down through the floor opening, onto the words on the Cenotaph. Press "Sunbeam" to see it. It is drawn straight down: at that moment the sun stands about 2.5° from overhead at Pretoria.',
        d_af: 'Om middag op 16 Desember skyn die son deur \'n opening in die koepel, af deur die vloeropening, op die woorde op die Senotaaf. Druk "Sonstraal" om dit te sien. Dit is reguit af geteken: op daardie oomblik staan die son by Pretoria sowat 2,5° van regoor af.' },
      { id: 'dome', p: [0, 34.6, 0], sec: true, t: 'Dome and gallery', t_af: 'Koepel en galery',
        d: 'A gallery at the top of the dome, reached by a long climb of stairs, looks down into the Hall of Heroes and the Cenotaph below.',
        d_af: '\'n Galery bo in die koepel, wat met \'n lang trap bereik word, kyk af in die Heldesaal en die Senotaaf daaronder.' },
      { id: 'window', p: [0, 18, -13.9], t: 'The great arched windows', t_af: 'Die groot boogvensters',
        d: 'Each face has a great arched window of yellow glass, about 12 m wide, which fills the hall with a golden light.',
        d_af: 'Elke kant het \'n groot boogvenster van geel glas, sowat 12 m breed, wat die saal met \'n goue lig vul.' },
      { id: 'band', p: [13.9, 26.5, -6], t: 'Band of chevrons', t_af: 'Band van chevrons',
        d: 'A band of chevrons runs round the building at about 26 m, under the shoulders.',
        d_af: '\'n Band chevrons loop op sowat 26 m om die gebou, onder die skouers.' },
      { id: 'top', p: [0, 33, -12.2], t: 'Shoulders and lattice windows', t_af: 'Skouers en tralievensters',
        d: 'Above 30 m each face curves back to the narrower top, giving the monument its outline; seven lattice windows light the upper chamber on each side.',
        d_af: 'Bo 30 m buig elke kant terug na die smaller top, wat die monument sy buitelyn gee; sewe tralievensters verlig die boonste ruimte aan elke kant.' },
      { id: 'door', p: [0, 12.6, -14.2], t: 'Entrance and buffalo head', t_af: 'Ingang en buffelkop',
        d: 'The entrance on the north face, with a buffalo head above the door (shown as a stand-in shape).',
        d_af: 'Die ingang aan die noordekant, met \'n buffelkop bo die deur (as \'n plekhouervorm gewys).' },
      { id: 'mother', p: [0, 4.5, -33], t: 'Voortrekker mother and children', t_af: 'Voortrekkermoeder en kinders',
        d: 'Anton van Wouw\'s bronze of a Voortrekker woman with two children, placed here at the foot of the north stair as in Moerdijk\'s drawing.',
        d_af: 'Anton van Wouw se brons van \'n Voortrekkervrou met twee kinders, hier aan die voet van die noordelike trap geplaas soos in Moerdijk se tekening.' },
      { id: 'wildebeest', p: [-6, 6, -19], t: 'Black wildebeest reliefs', t_af: 'Swartwildebees-reliëfs',
        d: 'Reliefs of black wildebeest on the podium beside the north stair.',
        d_af: 'Reliëfs van swartwildebeeste op die podium langs die noordelike trap.' },
      { id: 'statues', p: [15.3, 13.5, -15.3], t: 'The four leaders', t_af: 'Die vier leiers',
        d: 'Statues of Piet Retief, Andries Pretorius, Hendrik Potgieter and an unknown Voortrekker leader stand at the four corners (stand-in figures here, not portraits).',
        d_af: 'Beelde van Piet Retief, Andries Pretorius, Hendrik Potgieter en \'n onbekende Voortrekkerleier staan by die vier hoeke (hier plekhouerfigure, nie portrette nie).' },
      { id: 'laager', p: [38, 3, -38], ground: true, t: 'The laager of 64 wagons', t_af: 'Die laer van 64 waens',
        d: 'A ring of 64 ox-wagons carved in granite surrounds the monument, after the laager at Blood River/Ncome in 1838, with its gate on the north side.',
        d_af: '\'n Kring van 64 ossewaens in graniet gekap omring die monument, na die laer by Bloedrivier/Ncome in 1838, met sy hek aan die noordekant.' },
      { id: 'podium', p: [-18.5, 4, 8], t: 'The podium', t_af: 'Die podium',
        d: 'The monument stands on a square podium about 40 m wide whose walls flare out at the foot; the Cenotaph Hall is inside it.',
        d_af: 'Die monument staan op \'n vierkantige podium van sowat 40 m breed waarvan die mure onder uitswaai; die Senotaafsaal is daarbinne.' },
    ],
  },
};

const LAAGER_NOTE = 'An illustration built from the battle\'s sources: the number of wagons, how the gaps were closed and what stood inside and outside come from them; the wagons follow typical trek wagons (about 4.5 m long), shortened where the ring was too small; the people and animals are stand-in figures, far fewer than there were.';
const LAAGER_NOTE_AF = '\'n Illustrasie uit die geveg se bronne: die aantal waens, hoe die gapings gesluit is en wat binne en buite gestaan het, kom daaruit; die waens volg tipiese trekwaens (sowat 4,5 m lank), korter waar die kring te klein was; die mense en diere is plekhouerfigure, baie minder as wat daar was.';
VIEWERS['laager-ncome'] = { title: 'The laager at Blood River / Ncome, 16 December 1838', title_af: 'Die laer by Bloedrivier / Ncome, 16 Desember 1838', laager: true,
  note: LAAGER_NOTE, note_af: LAAGER_NOTE_AF,
  sources: [['Battle of Blood River (Wikipedia)', 'https://en.wikipedia.org/wiki/Battle_of_Blood_River'], ['G. Chadwick, The Battle of Blood River (SA Military History Society)', 'https://samilitaryhistory.org/'], ['Blood River heritage site (Talana Museum account)', 'https://www.talana.co.za/']],
  hotspots: [
    { id: 'wagons', p: [0, 2.5, 33], t: '64 wagons, chained', t_af: '64 waens, vasgeketting', d: 'Sixty-four wagons were drawn into a ring, each one\'s draught pole run in under the wagon ahead.', d_af: 'Vier-en-sestig waens is in \'n kring getrek, elkeen se disselboom onder die wa voor hom ingeskuif.' },
    { id: 'barriers', p: [-22, 1.2, 24], t: 'Barriers and ladders', t_af: 'Hekke en lere', d: 'Movable wooden barriers and ladders were fastened between the wagon wheels to keep attackers out; they could be opened quickly to let the horsemen out.', d_af: 'Beweegbare houthekke en lere is tussen die wawiele vasgemaak om aanvallers uit te hou; hulle kon vinnig oopgemaak word om die ruiters uit te laat.' },
    { id: 'gate', p: [0, 2, -37], t: 'The gate and Ou Grietjie', t_af: 'Die hek en Ou Grietjie', d: 'A gap in the ring let mounted men sally out. Two small smoothbore guns stood at the corners; one was Grietjie, a 6-pounder carronade.', d_af: '\'n Opening in die kring het ruiters laat uitstorm. Twee klein gladloopkanonne het by die hoeke gestaan; een was Grietjie, \'n 6-ponder-karronade.' },
    { id: 'animals', p: [6, 2, -4], t: 'Horses and oxen inside', t_af: 'Perde en osse binne', d: 'The horses and cattle were kept inside, looked after by servants and agterryers (about 200; one later count gives 59).', d_af: 'Die perde en beeste is binne gehou, deur bediendes en agterryers versorg (sowat 200; een latere telling gee 59).' },
    { id: 'river', p: [52, 1, -26], t: 'The river and the hippo pool', t_af: 'Die rivier en die seekoeigat', d: 'The laager stood close to a steep drop into a deep hippo pool in the Ncome River, which guarded two sides; open ground in front gave attackers no cover.', d_af: 'Die laer het naby \'n steil wal na \'n diep seekoeigat in die Ncomerivier gestaan, wat twee kante beskerm het; oop grond voor het aanvallers geen skuiling gebied nie.' },
    { id: 'donga', p: [-30, 1, 52], t: 'The donga', t_af: 'Die donga', d: 'A deep gully along one side of the laager, where many of the attackers sheltered and died.', d_af: '\'n Diep sloot langs een kant van die laer, waar baie van die aanvallers skuiling gesoek het en gesterf het.' },
    { id: 'army', p: [-70, 2, -40], ground: true, t: 'The Zulu regiments', t_af: 'Die Zoeloe-regimente', d: 'Dingane\'s army, perhaps 10,000 to 15,000 men, attacked in waves at dawn; here a few hundred stand-in figures show where they came from.', d_af: 'Dingane se leër, miskien 10 000 tot 15 000 man, het in golwe teen dagbreek aangeval; hier wys \'n paar honderd plekhouerfigure waarvandaan hulle gekom het.' },
  ] };
VIEWERS['laager-vegkop'] = { title: 'The laager at Vegkop, 16 October 1836', title_af: 'Die laer by Vegkop, 16 Oktober 1836', laager: true,
  note: LAAGER_NOTE, note_af: LAAGER_NOTE_AF,
  sources: [['Battle of Vegkop (Wikipedia)', 'https://en.wikipedia.org/wiki/Battle_of_Vegkop']],
  hotspots: [
    { id: 'wagons', p: [0, 2.5, 27], t: '46 wagons in a circle', t_af: '46 waens in \'n kring', d: 'Hendrik Potgieter\'s people drew 46 wagons into a circle on the ridge after a warning two days before the attack.', d_af: 'Hendrik Potgieter se mense het 46 waens op die rant in \'n kring getrek ná \'n waarskuwing twee dae voor die aanval.' },
    { id: 'thorn', p: [-19, 1.2, 19], t: 'Thorn branches', t_af: 'Doringtakke', d: 'Thorn branches were packed under and between the wagons so that attackers could not crawl through.', d_af: 'Doringtakke is onder en tussen die waens ingepak sodat aanvallers nie kon deurkruip nie.' },
    { id: 'shelter', p: [0, 2.6, 0], t: 'The shelter in the middle', t_af: 'Die skuiling in die middel', d: 'Inside, four wagons formed a square, covered with hides and planks, to protect the women and children.', d_af: 'Binne het vier waens \'n vierkant gevorm, met velle en planke oorgetrek, om die vroue en kinders te beskerm.' },
    { id: 'defenders', p: [24, 1.6, 0], t: 'About 33 men and 7 boys', t_af: 'Sowat 33 mans en 7 seuns', d: 'They held their fire until the warriors were 20 to 30 metres away; each muzzle-loader could fire about four shots a minute. The attack lasted about half an hour.', d_af: 'Hulle het hul vuur teruggehou tot die krygers 20 tot 30 meter weg was; elke voorlaaier kon sowat vier skote per minuut skiet. Die aanval het sowat \'n halfuur geduur.' },
    { id: 'army', p: [-60, 2, -30], ground: true, t: 'Mzilikazi\'s regiments', t_af: 'Mzilikazi se regimente', d: 'Some 4,000 to 5,000 Ndebele surrounded the laager about 500 m out, then attacked from both sides, trying to drag the wagons apart and climb over them.', d_af: 'Sowat 4 000 tot 5 000 Ndebele het die laer op sowat 500 m omsingel en toe van albei kante aangeval, en probeer om die waens uitmekaar te trek en daaroor te klim.' },
  ] };

let cache = new Map();   // id → built model (kept between openings)
let open = null;         // the open viewer

export function hasViewer(id) { return !!VIEWERS[id]; }

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Open the 3D viewer for a replica. tr(key, fallback) gives interface text in the viewer's language. */
export async function openViewer(id, { lang = 'en', tr = (k, fb) => fb } = {}) {
  const cfg = VIEWERS[id]; if (!cfg) return;
  const isVeg = id === 'site-vegkop-monument';
  if (open) close();
  const af = lang === 'af', L = (o, k) => (af && o[k + '_af']) || o[k];
  const el = document.createElement('div');
  el.className = 'rv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', L(cfg, 'title'));
  el.innerHTML = `
    <div class="rv-bar">
      <div class="rv-title"><span class="rc-badge">3D</span> <b>${esc(L(cfg, 'title'))}</b> <span class="rv-tag">${esc(tr('rv.tag', 'Interpretive reconstruction'))}</span></div>
      <div class="rv-tools">
        ${isVeg ? '<button type="button" data-v="statue">'+(af?'Bronsbeeld':'Bronze statue')+'</button>' : ''}
        <button type="button" data-v="front">${esc(tr('rv.front', 'Front'))}</button>
        <button type="button" data-v="aerial">${esc(tr('rv.aerial', 'Aerial'))}</button>
        <button type="button" data-v="section" aria-pressed="false">${esc(tr('rv.section', 'Cut away'))}</button>
        <button type="button" data-v="sun" aria-pressed="false">${esc(tr('rv.sun', 'Sunbeam, 16 Dec'))}</button>
        <button type="button" data-v="grounds" aria-pressed="true">${esc(tr('rv.grounds', 'Grounds'))}</button>
        <button type="button" data-v="labels" aria-pressed="true">${esc(tr('rv.labels', 'Labels'))}</button>
        <button type="button" data-v="reset">${esc(tr('rv.reset', 'Reset'))}</button>
        <button type="button" data-v="full">${esc(tr('rv.full', 'Full screen'))}</button>
        <button type="button" data-v="close" class="rv-close" aria-label="${esc(tr('rv.close', 'Close'))}">×</button>
      </div>
    </div>
    <div class="rv-stage"><div class="rv-loading">${esc(tr('rv.loading', 'Building the model…'))}</div><div class="rv-pins"></div>
      <div class="rv-help">${infoClose(lang)}${esc(tr('rv.help', 'Drag to turn · scroll or pinch to zoom · Shift-drag or right-drag to move'))}</div></div>
    <aside class="rv-side">
      <ol class="rv-list"></ol>
      <div class="rv-info" hidden></div>
      <details class="rv-how"><summary>${esc(tr('rv.how', 'How this model is made'))}</summary>${infoClose(lang)}<p>${esc(L(cfg, 'note'))}</p>
        <ul>${cfg.sources.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul></details>
    </aside>`;
  document.body.append(el);
  if (cfg.laager || cfg.exteriorOnly) for (const v of ['section', 'sun']) el.querySelector(`[data-v="${v}"]`)?.remove();
  if (cfg.beamLabel) { const b = el.querySelector('[data-v="sun"]'); if (b) b.textContent = L(cfg, 'beamLabel'); }
  if (cfg.cleanModel) { el.querySelector('[data-v="labels"]')?.remove(); el.querySelector('.rv-list')?.setAttribute('hidden',''); el.querySelector('.rv-side')?.setAttribute('hidden',''); el.style.gridTemplateColumns = 'minmax(0, 1fr)'; }
  const stage = el.querySelector('.rv-stage'), pins = el.querySelector('.rv-pins'), list = el.querySelector('.rv-list'), info = el.querySelector('.rv-info');
  const state = { section: false, sun: false, grounds: true, labels: true, sel: null };
  open = { el, dispose: () => {} };

  let model = cache.get(id);
  if (!model) { model = await buildViewerModel(id); if (!model) { el.remove(); open = null; return; } cache.set(id, model); }
  if (open?.el !== el) return;   // closed while loading
  const { T, group, parts } = model;
  stage.querySelector('.rv-loading').remove();

  // ---- renderer, scene, lights
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  stage.prepend(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color('#c9d6df'); scene.fog = new T.Fog('#c9d6df', 260, 700);
  const hemi = new T.HemisphereLight('#eef4ff', '#6e5d42', 1.1); scene.add(hemi);
  const sun = new T.DirectionalLight('#fff3dc', 2.3); sun.position.set(isVeg ? -58 : 45, 90, isVeg ? 74 : -70); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 260 }); sun.shadow.bias = -0.0004;
  scene.add(sun);
  const ground = new T.Mesh(new T.CircleGeometry(600, 64).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#8c9a62', roughness: 1 }));
  ground.position.y = -0.41; ground.receiveShadow = true; scene.add(ground);
  // clipping: the cut-away removes the east half of the building so the inside can be seen
  const cut = new T.Plane(new T.Vector3(-1, 0, 0), 0);
  const clipped = [];
  for (const g of [parts.building, parts.inside]) g.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    if (!o.userData.rvOwn) { o.material = o.material.clone(); o.userData.rvOwn = true; }
    clipped.push(o.material);
  });
  parts.site.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(group);
  const apply = () => {
    for (const m of clipped) { m.clippingPlanes = state.section ? [cut] : null; m.needsUpdate = true; }
    parts.inside.visible = state.section; parts.beam.visible = state.sun; parts.site.visible = state.grounds; ground.visible = true;
    sun.intensity = state.sun ? (cfg.beamLabel ? .3 : 1.2) : 2.3;
    if (cfg.beamLabel) { const dusk = state.sun; scene.background.set(dusk ? '#1d2c3e' : '#c9d6df'); scene.fog.color.set(dusk ? '#1d2c3e' : '#c9d6df'); hemi.intensity = dusk ? .35 : 1.1; }   // the lighthouse lit at dusk
    for (const b of el.querySelectorAll('[data-v][aria-pressed]')) b.setAttribute('aria-pressed', String(!!state[{ section: 'section', sun: 'sun', grounds: 'grounds', labels: 'labels' }[b.dataset.v]]));
    renderList(); need();
  };

  // ---- camera and orbit (drag to turn, scroll or pinch to zoom, shift/right-drag or two fingers to move)
  const cam = new T.PerspectiveCamera(38, 1, 0.5, 2000);
  const fitVeg = Math.max(1,1.28*stage.clientHeight/Math.max(1,stage.clientWidth));
  const home = id === 'Q7538646' ? {theta:.62,phi:1.36,r:64,target:new T.Vector3(0,15.5,0)} : isVeg ? {theta:.22,phi:1.14,r:42*fitVeg,target:new T.Vector3(0,4.2,0)} : id === 'site-slagtersnek-monument' ? {theta:.46,phi:1.30,r:13,target:new T.Vector3(0,2.4,0)} : id === 'site-paardekraal-monument' ? {theta:.55,phi:1.34,r:36,target:new T.Vector3(0,9.0,0)} : id === 'site-vrouemonument' ? {theta:Math.PI-.55,phi:1.32,r:82,target:new T.Vector3(0,12,-10)} : cfg.cleanModel ? { theta: -0.58, phi: 1.23, r: 31, target: new T.Vector3(0,3.0,0) } : cfg.exteriorOnly ? { theta: 0.72, phi: 1.47, r: 42, target: new T.Vector3(0, 12.4, 0) } : cfg.laager ? { theta: Math.PI + 0.62, phi: 1.0, r: 95, target: new T.Vector3(0, 1, 0) } : { theta: Math.PI + 0.62, phi: 1.2, r: 105, target: new T.Vector3(0, 17, 0) };
  const o = { theta: home.theta, phi: home.phi, r: home.r, target: home.target.clone() };
  const place = () => {
    o.phi = Math.min(Math.max(o.phi, 0.08), 1.56); o.r = Math.min(Math.max(o.r, isVeg ? 1.5 : 8), 420);
    cam.position.set(o.target.x + o.r * Math.sin(o.phi) * Math.sin(o.theta), o.target.y + o.r * Math.cos(o.phi), o.target.z + o.r * Math.sin(o.phi) * Math.cos(o.theta));
    cam.lookAt(o.target); need();
  };
  const views = {
    statue: {theta:.08,phi:1.48,r:8.65*Math.max(1,fitVeg*.68),target:[0,9.13,0]},
    front: id === 'Q7538646' ? {theta:0,phi:1.45,r:62,target:[0,15.5,0]} : isVeg ? {theta:0,phi:1.38,r:40*fitVeg,target:[0,4.7,0]} : id === 'site-slagtersnek-monument' ? {theta:0,phi:1.42,r:12,target:[0,2.4,0]} : id === 'site-paardekraal-monument' ? {theta:0,phi:1.43,r:35,target:[0,9,0]} : id === 'site-vrouemonument' ? {theta:Math.PI,phi:1.53,r:84,target:[0,14,-12]} : cfg.cleanModel ? { theta: 0, phi: 1.42, r: 24, target: [0,3.0,0] } : cfg.exteriorOnly ? { theta: 0, phi: 1.48, r: 42, target: [0,12.4,0] } : { theta: Math.PI, phi: 1.42, r: 100, target: [0, 17, 0] },
    aerial: id === 'Q7538646' ? {theta:.7,phi:.62,r:74,target:[0,8,0]} : isVeg ? {theta:0,phi:.24,r:47*fitVeg,target:[0,1,0]} : id === 'site-slagtersnek-monument' ? {theta:.65,phi:.65,r:18,target:[0,2,0]} : id === 'site-paardekraal-monument' ? {theta:.65,phi:.65,r:47,target:[0,7,0]} : id === 'site-vrouemonument' ? {theta:Math.PI-.45,phi:.78,r:100,target:[0,4,-14]} : cfg.cleanModel ? { theta: -0.65, phi: 0.62, r: 38, target: [0,2.4,0] } : cfg.exteriorOnly ? { theta: 0.72, phi: 0.72, r: 48, target: [0,12.4,0] } : { theta: Math.PI + 0.7, phi: 0.55, r: 190, target: [0, 6, 0] },
    section: id === 'Q7538646' ? { theta: Math.PI / 2 - 0.3, phi: 1.3, r: 46, target: [0, 14, 0] } : { theta: Math.PI / 2 - 0.35, phi: 1.32, r: 82, target: [0, 18, 0] },
  };
  const go = (v) => { o.theta = v.theta; o.phi = v.phi; o.r = v.r; o.target.set(...v.target); place(); };
  const ptrs = new Map(); let last = null, pinch = null;
  const cv = renderer.domElement;
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = { x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button === 2 }; pinch = null; });
  cv.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (pinch) { o.r *= pinch.d / d; pan(mx - pinch.mx, my - pinch.my); place(); }
      pinch = { d, mx, my }; return;
    }
    if (!last) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y; last.x = e.clientX; last.y = e.clientY;
    if (last.pan) pan(dx, dy); else { o.theta -= dx * 0.006; o.phi -= dy * 0.005; }
    place();
  });
  const up = (e) => { ptrs.delete(e.pointerId); if (!ptrs.size) last = null; pinch = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); o.r *= Math.exp(e.deltaY * 0.0012); place(); }, { passive: false });
  function pan(dx, dy) {
    const k = o.r * 0.0016, right = new T.Vector3().setFromMatrixColumn(cam.matrix, 0), upv = new T.Vector3().setFromMatrixColumn(cam.matrix, 1);
    o.target.addScaledVector(right, -dx * k).addScaledVector(upv, dy * k); o.target.y = Math.max(o.target.y, 0);
  }
  const onKey = (e) => {
    if (e.key === 'Escape') { close(); return; }
    const k = { ArrowLeft: () => { o.theta += 0.08; }, ArrowRight: () => { o.theta -= 0.08; }, ArrowUp: () => { o.phi -= 0.06; }, ArrowDown: () => { o.phi += 0.06; }, '+': () => { o.r *= 0.9; }, '=': () => { o.r *= 0.9; }, '-': () => { o.r *= 1.1; } }[e.key];
    if (k) { e.preventDefault(); k(); place(); }
  };
  document.addEventListener('keydown', onKey);

  // ---- numbered features
  const spots = cfg.hotspots;
  function renderList() {
    const vis = spots.filter(s => (!s.sec || state.section) && (!s.ground || state.grounds));
    list.innerHTML = spots.map((s, i) => `<li><button type="button" data-spot="${s.id}" class="${state.sel === s.id ? 'on' : ''}" ${vis.includes(s) ? '' : 'data-hidden="1"'}><span class="rv-n">${i + 1}</span> ${esc(L(s, 't'))}${s.sec && !state.section ? ` <small>(${esc(tr('rv.inside', 'inside'))})</small>` : ''}</button></li>`).join('');
    pins.innerHTML = state.labels ? vis.map((s) => `<button type="button" class="rv-pin${state.sel === s.id ? ' on' : ''}" data-spot="${s.id}" title="${esc(L(s, 't'))}">${spots.indexOf(s) + 1}</button>`).join('') : '';
    need();
  }
  function select(sid) {
    const s = spots.find(x => x.id === sid); if (!s) return;
    if (s.sec && !state.section) { state.section = true; apply(); }
    if (sid === 'sunbeam' && !state.sun) { state.sun = true; apply(); }
    state.sel = sid;
    info.hidden = false;
    info.innerHTML = `${infoClose(lang)}<h3><span class="rv-n">${spots.indexOf(s) + 1}</span> ${esc(L(s, 't'))}</h3><p>${esc(L(s, 'd'))}</p>`;
    // turn towards the feature without changing the zoom much
    o.target.set(s.p[0] * 0.5, Math.max(4, s.p[1]), s.p[2] * 0.5);
    if (Math.hypot(s.p[0], s.p[2]) > 3) o.theta = Math.atan2(s.p[0], s.p[2]) + (s.sec ? 0 : 0.25);
    renderList(); place();
  }
  el.addEventListener('click', (e) => {
    const dismiss = e.target.closest('.atlas-info-close');
    if (dismiss) {
      e.stopPropagation();
      const box = dismiss.parentElement;
      if (box.matches('details')) { box.open = false; box.querySelector('summary').focus(); }
      else if (box === info) { state.sel = null; info.hidden = true; renderList(); place(); }
      else box.hidden = true;
      return;
    }
    const sp = e.target.closest('[data-spot]'); if (sp) { select(sp.dataset.spot); return; }
    const b = e.target.closest('[data-v]'); if (!b) return;
    const v = b.dataset.v;
    if (v === 'close') close();
    else if (v === 'front' || v === 'aerial' || (v === 'statue' && isVeg)) go(views[v]);
    else if (v === 'section') { state.section = !state.section; if (!state.section) state.sun = false; apply(); if (state.section) go(views.section); }
    else if (v === 'sun') { state.sun = !state.sun; if (state.sun) { state.section = true; go(views.section); } apply(); }
    else if (v === 'grounds' || v === 'labels') { state[v] = !state[v]; apply(); }
    else if (v === 'reset') { Object.assign(state, { section: false, sun: false, grounds: true, labels: true, sel: null }); info.hidden = true; go({ ...home, target: home.target.toArray() }); apply(); }
    else if (v === 'full') { if (document.fullscreenElement) document.exitFullscreen?.(); else el.requestFullscreen?.().catch(() => {}); }
  });

  // ---- drawing on demand (no animation loop: the view only changes when the viewer moves it)
  let raf = 0;
  function need() { if (!raf) raf = requestAnimationFrame(draw); }
  const v3 = new T.Vector3();
  function draw() {
    raf = 0;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (cv.width !== Math.round(w * renderer.getPixelRatio()) || cv.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }
    renderer.render(scene, cam);
    for (const b of pins.children) {
      const s = spots.find(x => x.id === b.dataset.spot);
      v3.set(...s.p).project(cam);
      const behind = v3.z > 1;
      b.style.display = behind ? 'none' : '';
      b.style.transform = `translate(${(v3.x * 0.5 + 0.5) * w}px, ${(-v3.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
    }
  }
  const ro = new ResizeObserver(() => need()); ro.observe(stage);
  open.dispose = () => {
    cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('keydown', onKey);
    scene.remove(group); renderer.dispose(); renderer.forceContextLoss?.(); ground.geometry.dispose(); ground.material.dispose();
    for (const m of clipped) m.clippingPlanes = null;
  };
  apply(); place();
  el.querySelector('[data-v="close"]').focus();
}

export function close() {
  if (!open) return;
  if (document.fullscreenElement === open.el) document.exitFullscreen?.();
  open.dispose(); open.el.remove(); open = null;
}
