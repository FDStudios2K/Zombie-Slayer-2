// Assets der Figuren. Austausch: docs/CHAR.md. hi = Menuefassung, mask = Zonenmaske (nur Spieler), scale = zusaetzliche Skalierung
const c = (id, x) => ({ glb: `./assets/chars/${id}.glb`, ...x }), p = id => c(id, { hi: `./assets/chars/${id}_hi.glb`, mask: `./assets/chars/${id}_mask.png` });
const t = (id, slot, bone, x) => ({ id, slot, bone, glb: `./assets/chars/gear/${id}.glb`, by: { p_einsatz: `./assets/chars/gear/${id}_f.glb` }, ...x });
export default {
  anims: { bin: './assets/anims/anims.bin', json: './assets/anims/anims.json' },
  chars: {
    p_soldat: p('p_soldat'), p_einsatz: p('p_einsatz'),
    z_arbeiter: c('z_arbeiter'), z_labor: c('z_labor'), z_strahl: c('z_strahl'), z_wache: c('z_wache'),
    z_verbrannt: c('z_verbrannt'), z_feuerwehr: c('z_feuerwehr'), z_schweisser: c('z_schweisser'), z_schichtleiter: c('z_schichtleiter'),
    m_langer: c('m_langer'), m_vielarm: c('m_vielarm'), m_kopflos: c('m_kopflos'), m_klumpen: c('m_klumpen'), m_beule: c('m_beule'), m_verwachsen: c('m_verwachsen'), m_ruecken: c('m_ruecken'), m_finger: c('m_finger'),
    b_koloss: c('b_koloss'), b_liquidator: c('b_liquidator'),
  },
  // Ansteckteile (tools/char_gear.py), knochenlokal in T-Pose, je Spieler angepasst. bone, pair = L/R gespiegelt, hidesHair = Haar ueber der Scheitelgrenze ausblenden (Zahl: Grenze um so viel hoeher, Objekt: je Spieler)
  gear: {
    muetze: t('muetze', 'head', 'head', { hidesHair: true }),
    barett: t('barett', 'head', 'head', { hidesHair: { p_einsatz: .035 } }),
    kapuze: t('kapuze', 'head', 'head', { hidesHair: { p_einsatz: .075 } }),
    helm_schutz: t('helm_schutz', 'head', 'head', { hidesHair: { p_einsatz: .04 } }),
    helm_stahl: t('helm_stahl', 'head', 'head', { hidesHair: true }),
    helm_kevlar: t('helm_kevlar', 'head', 'head', { hidesHair: true }),
    tuch: t('tuch', 'face', 'head'),
    atemmaske: t('atemmaske', 'face', 'head'),
    gasmaske: t('gasmaske', 'face', 'head', { hidesHair: true }),
    brille: t('brille', 'eyes', 'head'),
    schutzbrille: t('schutzbrille', 'eyes', 'head'),
    nachtsicht: t('nachtsicht', 'eyes', 'head'),
    ruck_klein: t('ruck_klein', 'back', 'chest'),
    ruck_sturm: t('ruck_sturm', 'back', 'chest'),
    flaschen: t('flaschen', 'back', 'chest'),
    ruck_funk: t('ruck_funk', 'back', 'chest'),
    schulter_kevlar: t('schulter_kevlar', 'shoulder', 'upperArm', { pair: true }),
    schulter_stahl: t('schulter_stahl', 'shoulder', 'upperArm', { pair: true }),
    knie_schoner: t('knie_schoner', 'knee', 'lowerLeg', { pair: true, pos: [0, .042, .006] }),
    knie_stahl: t('knie_stahl', 'knee', 'lowerLeg', { pair: true, pos: [0, .042, .006] }),
    dosimeter: t('dosimeter', 'belt', 'hips'),
    guertel_patronen: t('guertel_patronen', 'belt', 'hips'),
    funk: t('funk', 'radio', 'chest'),
  },
};
