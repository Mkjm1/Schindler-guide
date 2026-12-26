/* قالب المحتوى العربي لمخططات نظام SC: يتطبق تلقائياً على أي مخطط بنفس عناوين الصفحات */
var SC_TEMPLATE = {
 "name": "Schindler SC (MRL)",
 "badge": "مصعد MRL · نظام SC · مجموعة من مصعدين",
 "chainNote": "الترتيب مأخوذ من قراءة الصفحة 4 وهو تقريبي. طابقه دائماً ويه الصفحة نفسها، وخلي مهندس يراجعه قبل الاعتماد عليه.",
 "titles": {
  "Main supply#0": {
   "title": "التغذية الرئيسية",
   "desc": "السويچ JH، القواطع SIH/SIL/SIBS، قاطع التسريب JFIH، ريلي الأطوار RKPH",
   "keys": "المصعد طافي، قاطع يطب، أطوار"
  },
  "Power supply for the elevator#0": {
   "title": "تغذية المصعد والإنقاذ",
   "desc": "NGL 26V، جهاز AESD، بطاريات NSG، SCPOW و SCMAIN",
   "keys": "بطارية، إنقاذ، انقطاع كهرباء، البورد طافي"
  },
  "Power supply for the car#0": {
   "title": "تغذية الكابينة",
   "desc": "ضوء الكابينة LC، المروحة MVEC، الوزن LMS، تغذية الباب",
   "keys": "ضوء، مروحة، حمل زائد"
  },
  "Safety circuit#0": {
   "title": "سلسلة الأمان",
   "desc": "أهم صفحة: كل كونتاكتات الأمان ونقاط الفحص T1–T5",
   "keys": "المصعد واقف، سلسلة مفتوحة"
  },
  "Safety circuit auxiliaries#0": {
   "title": "ملحقات سلسلة الأمان",
   "desc": "لوحة REC فوق الكابينة، RESG بالبت، ESE للاستدعاء",
   "keys": "إنسبكشن، ريكول"
  },
  "Frequency converter and brake interface#0": {
   "title": "واجهة الإنفرتر والفرامل PEBO",
   "desc": "الفرامل MGB، كونتاكتات KB، الگفرنر KBV",
   "keys": "فرامل، إنقاذ يدوي"
  },
  "Frequency converter#0": {
   "title": "الإنفرتر VAB/VAP",
   "desc": "مداخل الكهرباء، الموتور، حساس الحرارة، الإنكودر",
   "keys": "إنفرتر، موتور"
  },
  "Machine#0": {
   "title": "الماكينة FML/PML",
   "desc": "موتور MH، ملفات الفرامل، مروحة MVE",
   "keys": "موتور، فرامل"
  },
  "Overspeed governor interface#0": {
   "title": "واجهة الگفرنر",
   "desc": "ملف التشغيل وملف الإرجاع عن بعد",
   "keys": "گفرنر، ضابط السرعة"
  },
  "COP Interface#0": {
   "title": "واجهة لوحة الكابينة COP",
   "desc": "زر الإنذار DA، المؤشرات، ضوء الطوارئ",
   "keys": "إنذار، أزرار الكابينة"
  },
  "Intercom interface#0": {
   "title": "واجهة الإنتركم",
   "desc": "أجهزة GSV وتغذيتها",
   "keys": "إنتركم"
  },
  "COP#0": {
   "title": "لوحة أزرار الكابينة COP",
   "desc": "أزرار الفتح والسد، الشاشة، الگونگ",
   "keys": "أزرار الكابينة، باب"
  },
  "Intercom#0": {
   "title": "الإنتركم AC TAI5",
   "desc": "الأجهزة بالطوابق والأسلاك",
   "keys": "إنتركم"
  },
  "Inputs and outputs in machine room#0": {
   "title": "مداخل ومخارج كابينة التحكم",
   "desc": "إشارات الإنقاذ، الزمور SUMM",
   "keys": "إنقاذ، زمور"
  },
  "Door drive#0": {
   "title": "محرك الباب VD15/35",
   "desc": "الستارة الضوئية RPHT، حافة الأمان KTL، NGT",
   "keys": "باب ما يسد، ستارة"
  },
  "BIO bus on landings#0": {
   "title": "BIO bus للطوابق 1",
   "desc": "أزرار الطوابق LOP، LCUX، باور NGO",
   "keys": "أزرار الطوابق، أسهم"
  },
  "BIO bus on landings#1": {
   "title": "BIO bus للطوابق 2",
   "desc": "مؤشرات الطوابق، الگونگ GA",
   "keys": "أزرار الطوابق، مؤشر"
  },
  "BIO bus on landings#2": {
   "title": "BIO bus: BIOGIO و RESG",
   "desc": "بورد مداخل ومخارج، شاشة الطابق ADIE",
   "keys": "شاشة الطابق"
  },
  "Group interconnections#0": {
   "title": "ربط المجموعة",
   "desc": "Ethernet بين المصعدين",
   "keys": "المصعدين ما يتقاسمون"
  },
  "Fire emergency recall#0": {
   "title": "استدعاء الحريق BR1",
   "desc": "سويچات وإشارات الحريق",
   "keys": "حريق"
  },
  "Fire emergency recall#1": {
   "title": "جدول إشارات الحريق",
   "desc": "أي إشارة مطلوبة حسب البلد",
   "keys": "حريق"
  },
  "Building monitoring#0": {
   "title": "مراقبة البناية",
   "desc": "إشارات عاطل، شغال، الباب مفتوح",
   "keys": "BMS، مراقبة"
  },
  "SPECI#0": {
   "title": "أداة الخدمة SPECI",
   "desc": "ربط التلفون أو جهاز الخدمة",
   "keys": "SPECI، خدمة"
  },
  "Hoistway lighting#0": {
   "title": "إنارة البئر",
   "desc": "ضوء البئر وسويچاته",
   "keys": "ضوء البئر"
  },
  "Safety circuit contacts#0": {
   "title": "كونتاكتات سلسلة الأمان 1",
   "desc": "قائمة وشرح الكونتاكتات",
   "keys": "أمان"
  },
  "Safety circuit contacts#1": {
   "title": "كونتاكتات سلسلة الأمان 2",
   "desc": "تكملة القائمة",
   "keys": "أمان"
  },
  "Car installation#0": {
   "title": "تركيبات الكابينة",
   "desc": "الجمپرات، ESE، البايباس، KSR",
   "keys": "سطح الكابينة، بايباس"
  },
  "Connection overview for drive#0": {
   "title": "توصيل الماكينة والإنفرتر",
   "desc": "نظرة عامة MRL",
   "keys": "تركيب، إنفرتر"
  },
  "Car installation#1": {
   "title": "تركيبات الكابينة 2",
   "desc": "أماكن البوردات على الكابينة",
   "keys": "سطح الكابينة"
  },
  "Car operating panel installation#0": {
   "title": "تركيب لوحة الكابينة",
   "desc": "COP و GNT",
   "keys": "أزرار الكابينة"
  },
  "Safety circuit installation#0": {
   "title": "تركيب سلسلة الأمان",
   "desc": "ترتيب الأبواب والبت فعلياً",
   "keys": "أمان، أبواب"
  },
  "BIO bus installation#0": {
   "title": "تركيب BIO bus",
   "desc": "ترتيب بوردات الطوابق",
   "keys": "أزرار الطوابق"
  },
  "Machine room installation#0": {
   "title": "تأريض غرفة المكائن",
   "desc": "أنظمة TT و TN",
   "keys": "تأريض"
  },
  "Travelling cable installation#0": {
   "title": "الكيبل المتحرك",
   "desc": "كل سلك ولونه ومقطعه",
   "keys": "كيبل الكابينة"
  },
  "Location overview for plugs#0": {
   "title": "فيشات بورد SCMAIN",
   "desc": "مكان كل فيشة على البورد",
   "keys": "فيشة، كونيكتر"
  }
 },
 "power": [
  {
   "h": "1. لوحة البناية",
   "b": "ثلاث أطوار + نيوترال + أرضي. قاطع التسريب <code>JFIH</code> (300mA نوع B) يحمي المصعد ويوصل للسويچ الرئيسي <code>JH</code>. نفس الصفحة بيها جدول حجم JH حسب تيار المصعد.",
   "v": [
    [
     "Main supply#0"
    ]
   ]
  },
  {
   "h": "2. السويچ JH وقاطع SIS",
   "b": "<code>JH</code> يقطع القدرة عن الإنفرتر. <code>SIS</code> يغذي التحكم. <code>RKPH</code> يراقب الأطوار، وإذا انقطع طور يفتح سلسلة الأمان.",
   "v": [
    [
     "Main supply#0"
    ],
    [
     "Power supply for the elevator#0"
    ]
   ]
  },
  {
   "h": "3. الإنفرتر ← الموتور",
   "b": "الأطوار تدخل الإنفرتر <code>ACVF</code> على <code>X1</code>، وتطلع U/V/W للموتور <code>MH</code> على <code>X2</code>. الإنكودر <code>TDIV</code> يرجّع السرعة و <code>THMH</code> يراقب الحرارة.",
   "v": [
    [
     "Frequency converter#0"
    ],
    [
     "Machine#0"
    ]
   ]
  },
  {
   "h": "4. باور سبلاي NGL + البطاريات",
   "b": "<code>NGL</code> يطلع حوالي 26V DC للتحكم. <code>NSG</code> تغذية طوارئ من بطاريتين 12V (<code>BATNSG</code>) مع فيوز <code>FBAT</code> وحساس <code>THBAT</code>. تشغّل الإنتركم والضوء وقت الانقطاع.",
   "v": [
    [
     "Power supply for the elevator#0"
    ]
   ]
  },
  {
   "h": "5. البورد الرئيسي SCMAIN",
   "b": "دماغ المصعد. منه تطلع سلسلة الأمان، و BIO bus للطوابق، و CAN للكابينة.",
   "v": [
    [
     "Power supply for the elevator#0"
    ],
    [
     "Location overview for plugs#0"
    ]
   ]
  },
  {
   "h": "6. الكيبل المتحرك ← SCCAR",
   "b": "يحمل تغذية AC للكابينة (POWC)، سلسلة الأمان (HK)، تغذية DC، خط CAN، والإنتركم.",
   "v": [
    [
     "Travelling cable installation#0"
    ],
    [
     "Power supply for the car#0"
    ]
   ]
  },
  {
   "h": "7. الباب واللوحة والضوء",
   "b": "من <code>SCCAR</code> تتغذى: محرك الباب (<code>NGT</code>)، الضوء <code>LC</code>، المروحة <code>MVEC</code>، ولوحة الأزرار <code>SCCOP</code>.",
   "v": [
    [
     "Power supply for the car#0"
    ],
    [
     "Door drive#0"
    ],
    [
     "COP#0"
    ]
   ]
  }
 ],
 "chain": [
  {
   "t": "T1",
   "h": "تغذية السلسلة",
   "b": "السلسلة تبدي من <code>VNGSK</code> على SCMAIN. إذا <b>T1</b> طافي، ماكو تغذية للسلسلة: افحص الفيوز والباور سبلاي قبل أي سويچ.",
   "v": [
    [
     "Safety circuit#0",
     "ص {p}",
     0.14,
     0.44,
     2.8
    ],
    [
     "Power supply for the elevator#0"
    ]
   ]
  },
  {
   "t": "T2",
   "h": "الماكينة والبئر والبت",
   "b": "<ul><li><code>JHM</code> و <code>JHM1</code>: سويچات الإيقاف</li><li><code>KHA</code>: الماكينة على التشغيل اليدوي</li><li><code>RKPH</code>: مراقبة الأطوار</li><li><code>KSS</code> / <code>KSS1</code>: ارتخاء الحبال</li><li><code>SKS</code>: سلسلة البئر (<code>KWS</code> فتحة صيانة، <code>KNT</code> باب طوارئ، المصدات <code>KP</code>/<code>KPG</code>)</li><li>البت: <code>JHSG</code> إيقاف، <code>JRESG</code> إنسبكشن، <code>KLSG</code> السلّم</li></ul>",
   "v": [
    [
     "Safety circuit#0",
     "ص {p}",
     0.25,
     0.78,
     2.2
    ]
   ]
  },
  {
   "t": "T3A",
   "h": "سطح الكابينة: الجزء الأول",
   "b": "يصعد بالكيبل عبر <code>HK</code> إلى <code>SCCAR</code>: <code>SISK</code>، الباراشوت <code>KF</code>/<code>KF1</code>، الحد النهائي <code>KNE</code>، لوحة الإنسبكشن <code>REC</code> ويه سويچ الإيقاف <code>JHC</code>.",
   "v": [
    [
     "Safety circuit#0",
     "ص {p}",
     0.27,
     0.2,
     2.4
    ]
   ]
  },
  {
   "t": "T3B",
   "h": "سطح الكابينة: الجزء الثاني",
   "b": "<code>JHC2</code>، <code>ETSL</code>، مخرج الطوارئ <code>KNA</code>، <code>KCBS</code>، <code>KLFFC</code>.",
   "v": [
    [
     "Safety circuit#0",
     "ص {p}",
     0.62,
     0.2,
     2.4
    ]
   ]
  },
  {
   "t": "T4",
   "h": "أبواب الطوابق وباب الكابينة",
   "b": "أبواب الطوابق: <code>KTS</code> و <code>2KTS</code>، والأقفال <code>KV</code> و <code>2KV</code> بالبئر، ويه ريلي <code>RTS</code>. بعدها السلسلة ترجع للكابينة على باب الكابينة <code>KTC</code> و <code>2KTC</code>. <code>RTTV</code> و <code>RTTC</code> ريليات فحص الأقفال والكونتاكتات.",
   "v": [
    [
     "Safety circuit#0",
     "أبواب الطوابق",
     0.85,
     0.82,
     2.6
    ],
    [
     "Safety circuit#0",
     "باب الكابينة",
     0.9,
     0.2,
     2.8
    ]
   ]
  },
  {
   "t": "T5",
   "h": "الإنفرتر والفرامل",
   "b": "السلسلة المكتملة تروح لواجهة الإنفرتر والفرامل وتسمح بالحركة. <code>JEM</code> سويچ الإنقاذ اليدوي.",
   "v": [
    [
     "Frequency converter and brake interface#0",
     "ص {p}",
     0.5,
     0.5,
     1.4
    ]
   ]
  }
 ],
 "faults": [
  {
   "icon": "🛑",
   "title": "المصعد واقف وما يستجيب",
   "steps": [
    {
     "t": "شوف LEDs نقاط الفحص على SCMAIN من T1 إلى T5. أول واحد طافي يحدد المقطع (استعمل المحاكي بقسم الأمان).",
     "v": [
      [
       "Safety circuit#0",
       "سلسلة الأمان",
       0.5,
       0.45,
       1.4
      ]
     ]
    },
    {
     "t": "إذا كلها طافية: افحص التغذية (JH، SIS، NGL، فيوزات البورد).",
     "v": [
      [
       "Main supply#0"
      ],
      [
       "Power supply for the elevator#0"
      ]
     ]
    },
    {
     "t": "إذا كلها شغالة: المشكلة مو بالسلسلة. شوف رسالة الخطأ على HMI أو SPECI.",
     "v": [
      [
       "SPECI#0"
      ]
     ]
    }
   ]
  },
  {
   "icon": "🚪",
   "title": "الباب ما يسد أو يرجع ينفتح",
   "steps": [
    {
     "t": "الستارة الضوئية RPHT: معنى LED البرتقالي يختلف حسب نوع الستارة. اقرا الملاحظة بالصفحة.",
     "v": [
      [
       "Door drive#0",
       "ستارة الباب",
       0.6,
       0.55,
       2
      ]
     ]
    },
    {
     "t": "حافة الأمان KTL وكونتاكت نهاية السد KET-S2.",
     "v": [
      [
       "Door drive#0"
      ]
     ]
    },
    {
     "t": "زر السد DT-S باللوحة.",
     "v": [
      [
       "COP#0"
      ]
     ]
    },
    {
     "t": "إذا الباب سد بس المصعد ما تحرك: ارجع لسلسلة الأمان، المقطع اللي ينتهي عند T4 (KTS و KV و KTC).",
     "v": [
      [
       "Safety circuit#0",
       "باب الكابينة",
       0.9,
       0.2,
       2.8
      ],
      [
       "Safety circuit#0",
       "أبواب الطوابق",
       0.85,
       0.82,
       2.6
      ]
     ]
    }
   ]
  },
  {
   "icon": "⏸️",
   "title": "يوقف بين الطوابق",
   "steps": [
    {
     "t": "السلسلة انفتحت أثناء الحركة؟ أكثر سبب: كونتاكت باب طابق KTS أو قفل KV يرجف.",
     "v": [
      [
       "Safety circuit#0",
       "أبواب الطوابق",
       0.85,
       0.82,
       2.6
      ],
      [
       "Safety circuit installation#0"
      ]
     ]
    },
    {
     "t": "ارتخاء الحبال KSS، الگفرنر KBV، الباراشوت KF.",
     "v": [
      [
       "Overspeed governor interface#0"
      ],
      [
       "Safety circuit#0",
       "KSS",
       0.25,
       0.78,
       2.2
      ]
     ]
    },
    {
     "t": "حرارة الموتور THMH أو خطأ الإنفرتر.",
     "v": [
      [
       "Frequency converter#0"
      ],
      [
       "Machine#0"
      ]
     ]
    },
    {
     "t": "انقطاع طور: RKPH.",
     "v": [
      [
       "Main supply#0"
      ]
     ]
    }
   ]
  },
  {
   "icon": "🔘",
   "title": "أزرار الطوابق أو الأسهم ما تشتغل",
   "steps": [
    {
     "t": "كلها عاطلة: خط BIO bus من SCMAIN، افحص 24V و BUS و 0V.",
     "v": [
      [
       "BIO bus on landings#0"
      ],
      [
       "BIO bus installation#0"
      ]
     ]
    },
    {
     "t": "طابق واحد عاطل: بورد LOP بهذا الطابق والفيشة XBIO.",
     "v": [
      [
       "BIO bus on landings#0"
      ],
      [
       "BIO bus on landings#1"
      ]
     ]
    },
    {
     "t": "من طابق معين ونازل: انقطاع بالسلك بين هذا الطابق واللي فوگه.",
     "v": [
      [
       "BIO bus installation#0"
      ]
     ]
    }
   ]
  },
  {
   "icon": "🔋",
   "title": "انقطاع كهرباء وناس محبوسين",
   "steps": [
    {
     "t": "الإنقاذ الأوتوماتيكي AESD والبطاريات BATNSG.",
     "v": [
      [
       "Power supply for the elevator#0"
      ]
     ]
    },
    {
     "t": "الإنقاذ اليدوي: سويچ JEM وفتح الفرامل، حسب إجراء الإنقاذ الرسمي فقط.",
     "v": [
      [
       "Frequency converter and brake interface#0"
      ]
     ]
    },
    {
     "t": "الإنتركم يشتغل على تغذية الطوارئ NSG.",
     "v": [
      [
       "Intercom interface#0"
      ],
      [
       "Intercom#0"
      ]
     ]
    }
   ]
  },
  {
   "icon": "💡",
   "title": "ضوء أو مروحة الكابينة عاطلة",
   "steps": [
    {
     "t": "الضوء LC وريلي RLC-A، والمروحة MVEC وريلياتها.",
     "v": [
      [
       "Power supply for the car#0"
      ]
     ]
    },
    {
     "t": "القاطع SIL، وأسلاك AC بالكيبل المتحرك.",
     "v": [
      [
       "Main supply#0"
      ],
      [
       "Travelling cable installation#0"
      ]
     ]
    }
   ]
  },
  {
   "icon": "📞",
   "title": "الإنتركم أو زر الإنذار",
   "steps": [
    {
     "t": "زر الإنذار DA ومؤشرات LAGC و LARC.",
     "v": [
      [
       "COP Interface#0"
      ]
     ]
    },
    {
     "t": "أجهزة GSV والأسلاك وتغذية NSG.",
     "v": [
      [
       "Intercom interface#0"
      ],
      [
       "Intercom#0"
      ]
     ]
    }
   ]
  }
 ],
 "dictPages": {
  "JH": "Main supply#0",
  "SIS": "Power supply for the elevator#0",
  "SIL": "Main supply#0",
  "SIBS": "Hoistway lighting#0",
  "JFIH": "Main supply#0",
  "RKPH": "Main supply#0",
  "NGL": "Power supply for the elevator#0",
  "NSG": "Power supply for the elevator#0",
  "BATNSG": "Power supply for the elevator#0",
  "AESD": "Power supply for the elevator#0",
  "SCMAIN": "Location overview for plugs#0",
  "SCPOW": "Power supply for the elevator#0",
  "SCCAR": "Power supply for the car#0",
  "SCCOP": "COP#0",
  "ACVF": "Frequency converter#0",
  "MH": "Machine#0",
  "MGB": "Machine#0",
  "KB": "Machine#0",
  "SB": "Frequency converter and brake interface#0",
  "PEBO": "Frequency converter and brake interface#0",
  "TDIV": "Frequency converter#0",
  "THMH": "Frequency converter#0",
  "KBV": "Overspeed governor interface#0",
  "MGBV": "Overspeed governor interface#0",
  "MGBV-A": "Overspeed governor interface#0",
  "KF": "Safety circuit#0",
  "KSS": "Safety circuit#0",
  "KNE": "Safety circuit#0",
  "KP": "Safety circuit#0",
  "KPG": "Safety circuit#0",
  "KTS": "Safety circuit#0",
  "KV": "Safety circuit#0",
  "KTC": "Safety circuit#0",
  "2KTS": "Safety circuit#0",
  "RTS": "Safety circuit#0",
  "RTTV": "Safety circuit#0",
  "RTTC": "Safety circuit#0",
  "JHC": "Safety circuit#0",
  "JHSG": "Safety circuit#0",
  "JHM": "Safety circuit#0",
  "JHT": "Door drive#0",
  "REC": "Safety circuit auxiliaries#0",
  "JREC": "Safety circuit auxiliaries#0",
  "DREC-U": "Safety circuit auxiliaries#0",
  "DREC-D": "Safety circuit auxiliaries#0",
  "DREC-E": "Safety circuit auxiliaries#0",
  "RESG": "Safety circuit auxiliaries#0",
  "ESE": "Car installation#0",
  "JRH": "Safety circuit auxiliaries#0",
  "JEM": "Frequency converter and brake interface#0",
  "KHA": "Safety circuit#0",
  "JUEKTS": "Car installation#0",
  "RPHT": "Door drive#0",
  "KTL": "Door drive#0",
  "KET-S2": "Door drive#0",
  "NGT": "Door drive#0",
  "MT": "Door drive#0",
  "DT-O": "COP#0",
  "DT-S": "COP#0",
  "DA": "COP Interface#0",
  "GSV": "Intercom interface#0",
  "LMS": "Power supply for the car#0",
  "LC": "Power supply for the car#0",
  "MVEC": "Power supply for the car#0",
  "LOP": "BIO bus on landings#0",
  "BIO bus": "BIO bus on landings#0",
  "LUET": "Inputs and outputs in machine room#0",
  "JBF": "Fire emergency recall#0",
  "KBF": "Fire emergency recall#0",
  "HMI": "Location overview for plugs#0",
  "SPECI": "SPECI#0",
  "SALSIS": "Safety circuit#0",
  "HK": "Travelling cable installation#0"
 },
 /* أسهم تكمل بصفحة ثانية والاسم بعيد عن السلك: [عنوان الصفحة، x، y، عنوان الصفحة، x، y، الاسم] */
 "links": [["Safety circuit", 947, 94, "Safety circuit", 958, 94, "JHC1"], ["Safety circuit", 1006, 94, "Door drive", 825, 238, "2JHCT-1"], ["Safety circuit", 1018, 94, "Door drive", 842, 238, "2JHCT-2"], ["Main supply", 1111.2, 649.1, "Hoistway lighting", 215.4, 93.5, "SIBS:2"], ["Main supply", 1111.2, 649.1, "Hoistway lighting", 215.4, 467.7, "SIBS:2"], ["Power supply for the elevator", 283.5, 671.8, "Power supply for the car", 204.1, 107.7, "LS-C"], ["Power supply for the elevator", 294.8, 671.8, "Power supply for the car", 226.8, 107.7, "NS-C"], ["Power supply for the elevator", 351.5, 671.8, "Power supply for the car", 283.5, 107.7, "LL-C"], ["Power supply for the elevator", 306.7, 671.8, "Power supply for the car", 260.2, 144.6, "PE-C"], ["Power supply for the elevator", 907.1, 309, "BIO bus on landings", 181.4, 119.1, "NGO-BB"], ["Power supply for the elevator", 362.8, 671.8, "Power supply for the car", 317.5, 107.7, "NL-C"], ["Power supply for the car", 204.1, 107.7, "Power supply for the elevator", 283.5, 626.5, "LS-C"], ["Power supply for the car", 226.8, 107.7, "Power supply for the elevator", 294.8, 626.5, "NS-C"], ["Power supply for the car", 283.5, 107.7, "Power supply for the elevator", 351.5, 626.5, "LL-C"], ["Power supply for the car", 317.5, 107.7, "Power supply for the elevator", 362.8, 626.5, "NL-C"], ["Safety circuit", 453.5, 314.6, "Frequency converter and brake interface", 184.3, 569.8, "NSG_SK_PEBO"], ["Safety circuit", 453.5, 314.6, "Frequency converter and brake interface", 226.8, 569.8, "NSG_SK_PEBO"], ["Frequency converter and brake interface", 1023.3, 48.2, "Frequency converter", 1003.5, 127.6, "CAN_RS422"], ["Frequency converter and brake interface", 184.3, 581.1, "Safety circuit", 925.5, 309, "SK_PEBO"], ["Frequency converter and brake interface", 1023.3, 107.7, "Frequency converter", 612.3, 124.7, "VSH"], ["Machine", 725.7, 172.9, "Frequency converter", 260.8, 666.1, "MH-W"], ["Frequency converter and brake interface", 782.4, 547, "Machine", 328.8, 172.9, "KB"], ["Frequency converter and brake interface", 782.4, 558.4, "Machine", 317.5, 172.9, "KB1"], ["Frequency converter and brake interface", 782.4, 569.8, "Machine", 306.1, 172.9, "KB2"], ["Frequency converter and brake interface", 782.4, 581.1, "Machine", 294.8, 172.9, "KB3"], ["Safety circuit", 731.3, 374.2, "Frequency converter and brake interface", 749.8, 178.6, "KBV1"], ["Safety circuit", 731.3, 385.5, "Frequency converter and brake interface", 749.8, 189.9, "KBV2"], ["Safety circuit", 1122.5, 413.9, "Frequency converter and brake interface", 497.5, 399.7, "ISK_JEM"], ["Power supply for the elevator", 782.4, 490.4, "Frequency converter and brake interface", 450.7, 652, "LB-BCM"], ["Power supply for the elevator", 782.4, 501.7, "Frequency converter and brake interface", 450.7, 674.6, "NS-BCM"], ["Intercom interface", 345.8, 640.6, "Intercom interface", 507.4, 326, "R_TC"], ["Intercom interface", 345.8, 654.8, "Intercom interface", 507.4, 340.2, "S_TC"]],
 /* نقاط ما يعبرها التتبع: مكثف الـ DC بين طرفي المحوّل */
 "cuts": [["Frequency converter", 250, 519]]
};
