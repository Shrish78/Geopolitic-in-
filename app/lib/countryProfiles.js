// Verified Geopolitical Country Reference Profiles (No fabricated statistics)

export const COUNTRY_PROFILES = {
  USA: {
    iso2: "US",
    officialName: "United States of America",
    capital: "Washington, D.C.",
    subregion: "North America",
    blocs: ["UN Security Council (P5)", "NATO", "G7", "G20", "Quad", "AUKUS"],
    strategicDomains: ["North Atlantic", "Indo-Pacific", "Global Reserve Currency", "Semiconductor Supply Chains"],
    overview: "Global security anchor and primary treaty ally across NATO and the Indo-Pacific, shaping trade policy, sanctions architecture, and strategic deterrence worldwide.",
    mapPos: { x: 20, y: 40 }
  },
  India: {
    iso2: "IN",
    officialName: "Republic of India",
    capital: "New Delhi",
    subregion: "South Asia",
    blocs: ["BRICS", "Quad", "G20", "SCO", "Commonwealth"],
    strategicDomains: ["Indian Ocean Region", "Himalayan Frontier", "Indo-Pacific Maritime Lanes", "Global South Diplomacy"],
    overview: "Major Indo-Pacific power balancing strategic autonomy across multi-aligned partnerships, maritime security in the Indian Ocean, and continental frontier deterrence.",
    mapPos: { x: 69, y: 53 }
  },
  China: {
    iso2: "CN",
    officialName: "People's Republic of China",
    capital: "Beijing",
    subregion: "East Asia",
    blocs: ["UN Security Council (P5)", "BRICS", "G20", "SCO", "RCEP"],
    strategicDomains: ["First Island Chain", "South China Sea", "Belt & Road Corridors", "Critical Minerals & Manufacturing"],
    overview: "Central industrial and strategic power in Asia driving regional maritime dynamics, global trade corridors, and great-power competition across technology and security.",
    mapPos: { x: 76, y: 42 }
  },
  Russia: {
    iso2: "RU",
    officialName: "Russian Federation",
    capital: "Moscow",
    subregion: "Eastern Europe & Northern Asia",
    blocs: ["UN Security Council (P5)", "BRICS", "SCO", "CSTO", "EAEU"],
    strategicDomains: ["Eastern European Front", "Black Sea", "Arctic Maritime Route", "Eurasian Energy Exports"],
    overview: "Transcontinental nuclear power shaping European security architecture, Eurasian energy flows, Arctic positioning, and non-Western diplomatic coalitions.",
    mapPos: { x: 68, y: 24 }
  },
  Iran: {
    iso2: "IR",
    officialName: "Islamic Republic of Iran",
    capital: "Tehran",
    subregion: "Western Asia",
    blocs: ["BRICS", "SCO", "OPEC", "OIC"],
    strategicDomains: ["Strait of Hormuz", "Persian Gulf", "Levant & Regional Security", "Nuclear Diplomacy"],
    overview: "Key West Asian state bordering the Strait of Hormuz, central to Middle Eastern security alignments, energy transit risk, and international nuclear negotiations.",
    mapPos: { x: 61, y: 46 }
  },
  Israel: {
    iso2: "IL",
    officialName: "State of Israel",
    capital: "Jerusalem",
    subregion: "Western Asia",
    blocs: ["OECD", "Major Non-NATO Ally (US)"],
    strategicDomains: ["Eastern Mediterranean", "Levant Security Theater", "Missile Defense & Cyber", "Regional Normalization"],
    overview: "Eastern Mediterranean state at the center of Levantine security dynamics, advanced defense technology cooperation, and Middle East diplomatic frameworks.",
    mapPos: { x: 56, y: 47 }
  },
  Ukraine: {
    iso2: "UA",
    officialName: "Ukraine",
    capital: "Kyiv",
    subregion: "Eastern Europe",
    blocs: ["EU Candidate", "Council of Europe", "OSCE"],
    strategicDomains: ["Eastern European Security", "Black Sea Grain Corridor", "European Defense Integration"],
    overview: "Frontline Eastern European state central to continental security, Black Sea maritime access, agricultural export corridors, and transatlantic defense coordination.",
    mapPos: { x: 55, y: 34 }
  },
  Pakistan: {
    iso2: "PK",
    officialName: "Islamic Republic of Pakistan",
    capital: "Islamabad",
    subregion: "South Asia",
    blocs: ["SCO", "OIC", "Commonwealth"],
    strategicDomains: ["Arabian Sea", "South Asian Deterrence", "China-Pakistan Economic Corridor", "Afghan Frontier"],
    overview: "South Asian nuclear state positioned at the crossroads of South Asia, Central Asia, and the Arabian Sea with key security and transit corridors.",
    mapPos: { x: 65, y: 49 }
  },
  Taiwan: {
    iso2: "TW",
    officialName: "Taiwan (Republic of China)",
    capital: "Taipei",
    subregion: "East Asia",
    blocs: ["APEC", "WTO"],
    strategicDomains: ["Taiwan Strait", "First Island Chain", "Advanced Semiconductor Fabrication"],
    overview: "Democratic island economy at the pivot of the First Island Chain and global advanced semiconductor manufacturing supply chains.",
    mapPos: { x: 80, y: 50 }
  },
  "United Kingdom": {
    iso2: "GB",
    officialName: "United Kingdom of Great Britain and Northern Ireland",
    capital: "London",
    subregion: "Northern Europe",
    blocs: ["UN Security Council (P5)", "NATO", "G7", "AUKUS", "Five Eyes", "Commonwealth"],
    strategicDomains: ["North Atlantic & GIUK Gap", "Global Financial Sanctions", "Indo-Pacific Naval Presence"],
    overview: "European maritime and nuclear power playing a central role in NATO deterrence, intelligence alliances, financial sanctions enforcement, and AUKUS defense cooperation.",
    mapPos: { x: 46, y: 31 }
  },
  France: {
    iso2: "FR",
    officialName: "French Republic",
    capital: "Paris",
    subregion: "Western Europe",
    blocs: ["UN Security Council (P5)", "EU", "NATO", "G7", "G20"],
    strategicDomains: ["European Strategic Autonomy", "Mediterranean & Sahel", "Indo-Pacific Overseas Territories"],
    overview: "Founding European Union power with independent nuclear deterrence, global diplomatic reach, and permanent sovereign territories across the Indian and Pacific Oceans.",
    mapPos: { x: 47, y: 35 }
  },
  Germany: {
    iso2: "DE",
    officialName: "Federal Republic of Germany",
    capital: "Berlin",
    subregion: "Central Europe",
    blocs: ["EU", "NATO", "G7", "G20"],
    strategicDomains: ["European Industrial Base", "NATO Eastern Flank Logistics", "European Energy Transition"],
    overview: "Europe's largest industrial economy and central pillar of European Union fiscal, trade, energy, and collective defense policy.",
    mapPos: { x: 50, y: 32 }
  },
  Japan: {
    iso2: "JP",
    officialName: "Japan",
    capital: "Tokyo",
    subregion: "East Asia",
    blocs: ["G7", "G20", "Quad", "CPTPP", "APEC"],
    strategicDomains: ["East China Sea", "Indo-Pacific Maritime Security", "Semiconductor & Industrial Technology"],
    overview: "Major East Asian economic and maritime power strengthening regional deterrence, alliance coordination, and resilient high-tech supply chains.",
    mapPos: { x: 85, y: 42 }
  },
  "South Korea": {
    iso2: "KR",
    officialName: "Republic of Korea",
    capital: "Seoul",
    subregion: "East Asia",
    blocs: ["G20", "OECD", "APEC", "RCEP"],
    strategicDomains: ["Korean Peninsula Deterrence", "Defense Manufacturing Exports", "Semiconductors & Shipbuilding"],
    overview: "Advanced Northeast Asian economy and strategic defense-industrial exporter anchoring stability on the Korean Peninsula and global chip supply chains.",
    mapPos: { x: 82, y: 42 }
  },
  "North Korea": {
    iso2: "KP",
    officialName: "Democratic People's Republic of Korea",
    capital: "Pyongyang",
    subregion: "East Asia",
    blocs: ["UN Member State"],
    strategicDomains: ["Korean Peninsula", "Ballistic Missile & Nuclear Testing", "Northeast Asian Security"],
    overview: "Isolated Northeast Asian state whose missile programs, nuclear posture, and bilateral defense ties shape regional deterrence and sanctions policy.",
    mapPos: { x: 81, y: 39 }
  },
  "Saudi Arabia": {
    iso2: "SA",
    officialName: "Kingdom of Saudi Arabia",
    capital: "Riyadh",
    subregion: "Western Asia",
    blocs: ["G20", "OPEC+", "GCC", "Arab League", "OIC"],
    strategicDomains: ["Global Oil Supply & OPEC+", "Red Sea & Persian Gulf", "Regional Mediation & Investment"],
    overview: "Key Middle Eastern energy producer and diplomatic broker linking global petroleum markets, Red Sea security, and regional economic diversification.",
    mapPos: { x: 59, y: 52 }
  },
  Turkey: {
    iso2: "TR",
    officialName: "Republic of Türkiye",
    capital: "Ankara",
    subregion: "Western Asia & Southeastern Europe",
    blocs: ["NATO", "G20", "OIC", "Organization of Turkic States"],
    strategicDomains: ["Turkish Straits (Bosphorus & Dardanelles)", "Black Sea", "Eastern Mediterranean & Levant"],
    overview: "Transcontinental NATO member controlling the Turkish Straits between the Black Sea and Mediterranean, acting as a pivotal bridge across Europe, Eurasia, and the Middle East.",
    mapPos: { x: 56, y: 41 }
  },
  Syria: {
    iso2: "SY",
    officialName: "Syrian Arab Republic",
    capital: "Damascus",
    subregion: "Western Asia",
    blocs: ["Arab League", "OIC"],
    strategicDomains: ["Levant Cross-Border Security", "Eastern Mediterranean", "Regional Reconstruction & Diplomacy"],
    overview: "Strategic Levantine state intersecting major Middle Eastern corridors, regional security actors, and international diplomatic realignments."
  },
  Lebanon: {
    iso2: "LB",
    officialName: "Lebanese Republic",
    capital: "Beirut",
    subregion: "Western Asia",
    blocs: ["Arab League", "OIC", "Francophonie"],
    strategicDomains: ["Eastern Mediterranean", "Southern Border Stability", "Economic & Institutional Reform"],
    overview: "Eastern Mediterranean nation navigating domestic institutional recovery alongside cross-border security dynamics in the Levant."
  },
  Palestine: {
    iso2: "PS",
    officialName: "State of Palestine",
    capital: "Ramallah / East Jerusalem",
    subregion: "Western Asia",
    blocs: ["UN Observer State", "Arab League", "OIC"],
    strategicDomains: ["Gaza & West Bank", "Humanitarian Corridors", "Middle East Peace Diplomacy"],
    overview: "Focal point of Middle Eastern diplomacy, international humanitarian law, and regional ceasefires affecting wider West Asian stability."
  },
  Yemen: {
    iso2: "YE",
    officialName: "Republic of Yemen",
    capital: "Sanaa (constitutional) / Aden (interim)",
    subregion: "Western Asia",
    blocs: ["Arab League", "OIC"],
    strategicDomains: ["Bab el-Mandeb Strait", "Red Sea Shipping Lanes", "Gulf of Aden"],
    overview: "Arabian Peninsula state commanding the Bab el-Mandeb chokepoint between the Red Sea and Gulf of Aden, critical to Asia-Europe maritime trade."
  },
  Egypt: {
    iso2: "EG",
    officialName: "Arab Republic of Egypt",
    capital: "Cairo",
    subregion: "Northern Africa",
    blocs: ["BRICS", "African Union", "Arab League", "OIC"],
    strategicDomains: ["Suez Canal Maritime Artery", "Eastern Mediterranean", "Nile Basin & Horn of Africa"],
    overview: "North African and Middle Eastern anchor controlling the Suez Canal, playing a key mediating role in regional ceasefires and African security.",
    mapPos: { x: 55, y: 50 }
  },
  UAE: {
    iso2: "AE",
    officialName: "United Arab Emirates",
    capital: "Abu Dhabi",
    subregion: "Western Asia",
    blocs: ["BRICS", "GCC", "OPEC", "Arab League"],
    strategicDomains: ["Persian Gulf Trade & Aviation Hub", "Maritime Logistics", "Energy & Sovereign Capital"],
    overview: "Gulf trade, finance, and logistics center linking Middle Eastern energy markets with South Asian, African, and global capital flows.",
    mapPos: { x: 62, y: 52 }
  },
  Iraq: {
    iso2: "IQ",
    officialName: "Republic of Iraq",
    capital: "Baghdad",
    subregion: "Western Asia",
    blocs: ["OPEC", "Arab League", "OIC"],
    strategicDomains: ["Mesopotamian Energy Basin", "Persian Gulf Access", "Regional Security Balance"],
    overview: "Major OPEC oil producer positioned between Iran, Turkey, and the Gulf Arab states, balancing domestic stability and regional diplomacy."
  },
  Afghanistan: {
    iso2: "AF",
    officialName: "Afghanistan",
    capital: "Kabul",
    subregion: "South-Central Asia",
    blocs: ["SAARC", "OIC"],
    strategicDomains: ["Central-South Asia Transit", "Counter-Terrorism & Border Security", "Humanitarian Diplomacy"],
    overview: "Landlocked hub connecting Central Asia, South Asia, and Iran, with major implications for regional border security and diplomatic engagement.",
    mapPos: { x: 64, y: 45 }
  },
  Bangladesh: {
    iso2: "BD",
    officialName: "People's Republic of Bangladesh",
    capital: "Dhaka",
    subregion: "South Asia",
    blocs: ["BIMSTEC", "SAARC", "Commonwealth", "OIC"],
    strategicDomains: ["Bay of Bengal", "South Asian Trade Corridors", "Climate & Delta Resilience"],
    overview: "Key Bay of Bengal economy shaping South Asian connectivity, regional manufacturing supply chains, and maritime cooperation.",
    mapPos: { x: 72, y: 53 }
  },
  Nepal: {
    iso2: "NP",
    officialName: "Federal Democratic Republic of Nepal",
    capital: "Kathmandu",
    subregion: "South Asia",
    blocs: ["SAARC", "BIMSTEC", "UN Member State"],
    strategicDomains: ["Himalayan Transit Corridor", "Hydropower & Energy Diplomacy", "India-China Regional Balance"],
    overview: "Himalayan republic situated between India and China, central to South Asian hydropower connectivity, cross-border trade, and regional diplomacy.",
    mapPos: { x: 70, y: 49 }
  },
  "Sri Lanka": {
    iso2: "LK",
    officialName: "Democratic Socialist Republic of Sri Lanka",
    capital: "Sri Jayawardenepura Kotte / Colombo",
    subregion: "South Asia",
    blocs: ["BIMSTEC", "SAARC", "IORA", "Commonwealth"],
    strategicDomains: ["Indian Ocean Shipping Lanes", "Strategic Ports & Maritime Logistics", "Economic Recovery & Sovereign Debt Diplomacy"],
    overview: "Indian Ocean island nation positioned along primary East-West maritime shipping routes, shaping regional port diplomacy and Indian Ocean security.",
    mapPos: { x: 69, y: 59 }
  },
  Myanmar: {
    iso2: "MM",
    officialName: "Republic of the Union of Myanmar",
    capital: "Naypyidaw",
    subregion: "Southeast Asia",
    blocs: ["ASEAN", "BIMSTEC"],
    strategicDomains: ["Bay of Bengal & Andaman Sea", "Southeast Asian Border Stability", "Regional Trade Corridors"],
    overview: "Strategic Southeast Asian state linking India, China, and mainland ASEAN, facing complex internal conflict and regional diplomacy."
  },
  Philippines: {
    iso2: "PH",
    officialName: "Republic of the Philippines",
    capital: "Manila",
    subregion: "Southeast Asia",
    blocs: ["ASEAN", "APEC", "RCEP"],
    strategicDomains: ["South China Sea", "Luzon Strait", "Indo-Pacific Maritime Alliances"],
    overview: "Archipelagic Southeast Asian state at the intersection of the South China Sea and Luzon Strait, pivotal to regional maritime law and treaty alliances."
  },
  Australia: {
    iso2: "AU",
    officialName: "Commonwealth of Australia",
    capital: "Canberra",
    subregion: "Oceania",
    blocs: ["Quad", "AUKUS", "Five Eyes", "G20", "CPTPP", "Commonwealth"],
    strategicDomains: ["Indo-Pacific Maritime Security", "Critical Minerals & LNG Exports", "Pacific Islands Diplomacy"],
    overview: "Indo-Pacific middle power and major resources exporter anchoring AUKUS, Quad, and Five Eyes defense and intelligence cooperation.",
    mapPos: { x: 83, y: 74 }
  },
  Canada: {
    iso2: "CA",
    officialName: "Canada",
    capital: "Ottawa",
    subregion: "North America",
    blocs: ["NATO", "G7", "G20", "Five Eyes", "CPTPP", "Commonwealth"],
    strategicDomains: ["Arctic Sovereignty", "North American Defense (NORAD)", "Energy & Critical Minerals"],
    overview: "G7 and NATO ally spanning the Atlantic, Pacific, and Arctic oceans with deep economic integration across North America and the Indo-Pacific.",
    mapPos: { x: 20, y: 27 }
  },
  Brazil: {
    iso2: "BR",
    officialName: "Federative Republic of Brazil",
    capital: "Brasília",
    subregion: "South America",
    blocs: ["BRICS", "G20", "Mercosur"],
    strategicDomains: ["South Atlantic", "Global Agricultural & Energy Commodities", "Amazon Climate Diplomacy"],
    overview: "Largest Latin American economy and founding BRICS member shaping Global South diplomacy, global food exports, and climate governance.",
    mapPos: { x: 32, y: 66 }
  },
  "South Africa": {
    iso2: "ZA",
    officialName: "Republic of South Africa",
    capital: "Pretoria (executive)",
    subregion: "Southern Africa",
    blocs: ["BRICS", "G20", "African Union", "SADC", "Commonwealth"],
    strategicDomains: ["Cape of Good Hope Sea Lane", "Continental Diplomacy", "Critical Minerals"],
    overview: "Leading African industrial economy commanding the Cape sea route between the Atlantic and Indian Oceans and driving BRICS and African Union diplomacy.",
    mapPos: { x: 54, y: 76 }
  },
  Mexico: {
    iso2: "MX",
    officialName: "United Mexican States",
    capital: "Mexico City",
    subregion: "North America",
    blocs: ["G20", "USMCA", "OECD", "APEC"],
    strategicDomains: ["North American Supply Chains", "Cross-Border Trade & Migration", "Pacific-Atlantic Corridors"],
    overview: "Major North American manufacturing and trade partner at the nexus of USMCA industrial nearshoring and hemispheric diplomacy."
  },
  Venezuela: {
    iso2: "VE",
    officialName: "Bolivarian Republic of Venezuela",
    capital: "Caracas",
    subregion: "South America",
    blocs: ["OPEC", "CELAC"],
    strategicDomains: ["Caribbean Basin", "Energy Reserves & Sanctions", "Latin American Diplomacy"],
    overview: "Major Caribbean and South American oil-producing state central to regional energy geopolitics, sanctions policy, and hemispheric migration."
  },
  Poland: {
    iso2: "PL",
    officialName: "Republic of Poland",
    capital: "Warsaw",
    subregion: "Central Europe",
    blocs: ["EU", "NATO", "Three Seas Initiative"],
    strategicDomains: ["NATO Eastern Flank", "Baltic Sea Security", "European Defense Modernization"],
    overview: "Frontline NATO and European Union member serving as the primary logistical and defense hub on Europe's eastern flank."
  },
  Italy: {
    iso2: "IT",
    officialName: "Italian Republic",
    capital: "Rome",
    subregion: "Southern Europe",
    blocs: ["EU", "NATO", "G7", "G20"],
    strategicDomains: ["Central Mediterranean", "North Africa Energy Links", "European Industrial Policy"],
    overview: "G7 Mediterranean power bridging European Union policy with North African energy corridors and maritime security."
  },
  Spain: {
    iso2: "ES",
    officialName: "Kingdom of Spain",
    capital: "Madrid",
    subregion: "Southern Europe",
    blocs: ["EU", "NATO", "OECD"],
    strategicDomains: ["Strait of Gibraltar", "Euro-Mediterranean & Ibero-American Ties", "Renewable Energy Infrastructure"],
    overview: "European Union and NATO member positioned at the Strait of Gibraltar with strategic diplomatic ties across North Africa and Latin America."
  },
  Belgium: {
    iso2: "BE",
    officialName: "Kingdom of Belgium",
    capital: "Brussels",
    subregion: "Western Europe",
    blocs: ["EU", "NATO", "Benelux"],
    strategicDomains: ["EU Institutional Headquarters", "NATO Headquarters", "North Sea Logistics"],
    overview: "Diplomatic capital of Europe hosting the primary institutions of the European Union and NATO alliance headquarters."
  },
  Switzerland: {
    iso2: "CH",
    officialName: "Swiss Confederation",
    capital: "Bern",
    subregion: "Central Europe",
    blocs: ["EFTA", "UN Geneva Host", "OSCE"],
    strategicDomains: ["Multilateral Diplomacy & Neutrality", "International Humanitarian Law", "Global Banking & Financial Flows"],
    overview: "Neutral Alpine state hosting United Nations agencies, international humanitarian institutions, and global diplomatic summits."
  },
  Sudan: {
    iso2: "SD",
    officialName: "Republic of the Sudan",
    capital: "Khartoum",
    subregion: "Northeast Africa",
    blocs: ["African Union", "Arab League", "IGAD"],
    strategicDomains: ["Red Sea Coastline", "Nile Basin", "Horn of Africa & Sahel Stability"],
    overview: "Northeast African state linking the Nile basin, the Sahel, and the Red Sea corridor, facing critical regional mediation and humanitarian dynamics."
  },
  Somalia: {
    iso2: "SO",
    officialName: "Federal Republic of Somalia",
    capital: "Mogadishu",
    subregion: "Horn of Africa",
    blocs: ["African Union", "Arab League", "EAC", "IGAD"],
    strategicDomains: ["Gulf of Aden & Indian Ocean", "Horn of Africa Maritime Security", "Counter-Insurgency"],
    overview: "Horn of Africa coastal state bordering the Gulf of Aden and Indian Ocean, key to regional maritime security and East African integration."
  },
  Ethiopia: {
    iso2: "ET",
    officialName: "Federal Democratic Republic of Ethiopia",
    capital: "Addis Ababa",
    subregion: "Horn of Africa",
    blocs: ["BRICS", "African Union (Host)", "IGAD"],
    strategicDomains: ["Horn of Africa Diplomacy", "Nile Basin Hydropolitics", "Red Sea Access"],
    overview: "Diplomatic seat of the African Union and major Horn of Africa state central to regional trade, Nile water diplomacy, and East African stability."
  },
  Nigeria: {
    iso2: "NG",
    officialName: "Federal Republic of Nigeria",
    capital: "Abuja",
    subregion: "West Africa",
    blocs: ["African Union", "ECOWAS", "OPEC", "Commonwealth"],
    strategicDomains: ["Gulf of Guinea", "West African Security & ECOWAS", "African Energy Markets"],
    overview: "West Africa's largest economy and energy producer anchoring ECOWAS diplomacy and Gulf of Guinea maritime security.",
    mapPos: { x: 49, y: 58 }
  },
  Indonesia: {
    iso2: "ID",
    officialName: "Republic of Indonesia",
    capital: "Jakarta",
    subregion: "Southeast Asia",
    blocs: ["ASEAN", "G20", "BRICS", "APEC", "RCEP"],
    strategicDomains: ["Strait of Malacca & Archipelagic Straits", "Indo-Pacific Diplomacy", "Nickel & Critical Minerals"],
    overview: "Largest Southeast Asian nation straddling vital maritime straits between the Indian and Pacific Oceans and anchoring ASEAN diplomacy.",
    mapPos: { x: 78, y: 63 }
  },
  Vietnam: {
    iso2: "VN",
    officialName: "Socialist Republic of Vietnam",
    capital: "Hanoi",
    subregion: "Southeast Asia",
    blocs: ["ASEAN", "APEC", "CPTPP", "RCEP"],
    strategicDomains: ["South China Sea", "Global Manufacturing Diversification", "Multi-Directional Diplomacy"],
    overview: "Dynamic Southeast Asian economy balancing major-power partnerships while playing a vital role in global supply chains and South China Sea diplomacy."
  }
};

export function iso2ToFlag(iso2) {
  if (!iso2 || typeof iso2 !== "string" || iso2.length !== 2) return "🌐";
  const upper = iso2.toUpperCase();
  const base = 127397;
  return String.fromCodePoint(upper.charCodeAt(0) + base, upper.charCodeAt(1) + base);
}
