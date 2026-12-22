/**
 * Utility to format Indonesian civil servant (PNS) names and academic degrees.
 * Standardizes casing: Title Case for names, correct prefix casing (e.g. H., Hj., drg., dr., Dr., Ir.) 
 * and perfect suffix capitalization with standard dot placements (e.g. S.Pd., S.Kom., M.Si., S.E., M.M.).
 */

const degreeMap: Record<string, string> = {
  's.pd': 'S.Pd.',
  'spd': 'S.Pd.',
  'm.pd': 'M.Pd.',
  'mpd': 'M.Pd.',
  's.kom': 'S.Kom.',
  'skom': 'S.Kom.',
  'm.kom': 'M.Kom.',
  'mkom': 'M.Kom.',
  's.e': 'S.E.',
  'se': 'S.E.',
  'm.m': 'M.M.',
  'mm': 'M.M.',
  's.h': 'S.H.',
  'sh': 'S.H.',
  'm.h': 'M.H.',
  'mh': 'M.H.',
  's.ip': 'S.IP.',
  'sip': 'S.IP.',
  'm.si': 'M.Si.',
  'msi': 'M.Si.',
  's.sos': 'S.Sos.',
  'ssos': 'S.Sos.',
  'a.md': 'A.Md.',
  'amd': 'A.Md.',
  's.t': 'S.T.',
  'st': 'S.T.',
  'm.t': 'M.T.',
  'mt': 'M.T.',
  's.psi': 'S.Psi.',
  'spsi': 'S.Psi.',
  'm.psi': 'M.Psi.',
  'mpsi': 'M.Psi.',
  's.kep': 'S.Kep.',
  'skep': 'S.Kep.',
  'ns': 'Ns.',
  'ns.': 'Ns.',
  's.st': 'S.ST.',
  'sst': 'S.ST.',
  's.stat': 'S.Stat.',
  'sstat': 'S.Stat.',
  's.farm': 'S.Farm.',
  'sfarm': 'S.Farm.',
  'apt': 'Apt.',
  'apt.': 'Apt.',
  's.si': 'S.Si.',
  'ssi': 'S.Si.',
  'm.ak': 'M.Ak.',
  'mak': 'M.Ak.',
  's.ak': 'S.Ak.',
  'sak': 'S.Ak.',
  's.ag': 'S.Ag.',
  'sag': 'S.Ag.',
  'm.ag': 'M.Ag.',
  'mag': 'M.Ag.',
  'b.sc': 'B.Sc.',
  'bsc': 'B.Sc.',
  'ph.d': 'Ph.D.',
  'phd': 'Ph.D.',
  'm.b.a': 'M.B.A.',
  'mba': 'M.B.A.',
  'm.eng': 'M.Eng.',
  'meng': 'M.Eng.',
  's.hut': 'S.Hut.',
  'shut': 'S.Hut.',
  's.tp': 'S.Tp.',
  'sip.': 'S.IP.',
  'stp': 'S.Tp.',
  's.pt': 'S.Pt.',
  'spt': 'S.Pt.',
  's.pi': 'S.Pi.',
  'spi': 'S.Pi.',
  's.kh': 'S.KH.',
  'skh': 'S.KH.',
  's.kg': 'S.KG.',
  'skg': 'S.KG.',
  's.ked': 'S.Ked.',
  'sked': 'S.Ked.',
};

export function formatNameWithDegrees(rawName: string): string {
  if (!rawName) return '';
  
  // Replace multiple spaces and trim
  let cleanRaw = rawName.replace(/\s+/g, ' ').trim();
  
  let namePart = '';
  const backDegrees: string[] = [];
  
  // Check if there is a comma separating the name and academic degrees
  if (cleanRaw.includes(',')) {
    const commaIndex = cleanRaw.indexOf(',');
    namePart = cleanRaw.substring(0, commaIndex).trim();
    const degreesString = cleanRaw.substring(commaIndex + 1).trim();
    
    // Split degrees by comma and clean up individual degrees
    const rawDegrees = degreesString.split(',').map(d => d.trim()).filter(Boolean);
    for (const rd of rawDegrees) {
      // Further split by space if multiple space-separated degrees are listed (e.g. "S.Kom M.T.")
      const parts = rd.split(' ').map(p => p.trim()).filter(Boolean);
      for (const p of parts) {
        backDegrees.push(p);
      }
    }
  } else {
    // No comma. Check word by word from left to right to separate name and degrees
    const words = cleanRaw.split(' ');
    const nameWords: string[] = [];
    const possibleDegrees: string[] = [];
    
    // Common back degree identifiers to help detect them if no comma was provided
    const degreeIdentifiers = [
      'sh', 'se', 'mm', 'st', 'st.', 'skom', 's.kom', 'mkom', 'm.kom', 'spd', 's.pd', 'mpd', 'm.pd',
      'msi', 'm.si', 'amd', 'a.md', 'skep', 's.kep', 'ns', 'ns.', 'phd', 'ph.d', 'meng', 'm.eng', 
      'ssc', 's.si', 's.sos', 'ssos', 'sip', 's.ip', 's.st', 'sst', 's.stat', 'sstat', 's.farm', 'sfarm',
      'apt', 'apt.', 'm.ak', 'mak', 's.ak', 'sak', 's.ag', 'sag', 'm.ag', 'mag', 'b.sc', 'bsc', 'mba', 'm.b.a',
      'shut', 's.hut', 'stp', 's.tp', 'spt', 's.pt', 'spi', 's.pi', 'skh', 's.kh', 'skg', 's.kg', 'sked', 's.ked'
    ];
    
    let degreeStarted = false;
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const lowerW = w.toLowerCase().replace(/\./g, '');
      
      const looksLikeDegree = degreeIdentifiers.includes(w.toLowerCase()) || 
                              degreeIdentifiers.includes(w.toLowerCase() + '.') ||
                              w.toLowerCase().startsWith('s.') || 
                              w.toLowerCase().startsWith('m.') || 
                              w.toLowerCase().startsWith('a.') ||
                              degreeIdentifiers.includes(lowerW);
                              
      // Degrees shouldn't start at the very first word (which might be name or a front title like Ir.)
      if (looksLikeDegree && i > 0) {
        degreeStarted = true;
      }
      
      if (degreeStarted) {
        possibleDegrees.push(w);
      } else {
        nameWords.push(w);
      }
    }
    
    if (possibleDegrees.length > 0) {
      namePart = nameWords.join(' ');
      backDegrees.push(...possibleDegrees);
    } else {
      namePart = cleanRaw;
    }
  }
  
  // Custom dictionary for front titles (prefixes)
  const frontTitlesDict: Record<string, string> = {
    'h': 'H.',
    'h.': 'H.',
    'hj': 'Hj.',
    'hj.': 'Hj.',
    'drh': 'drh.',
    'drh.': 'drh.',
    'drg': 'drg.',
    'drg.': 'drg.',
    'ir': 'Ir.',
    'ir.': 'Ir.',
    'drs': 'Drs.',
    'drs.': 'Drs.',
    'dra': 'Dra.',
    'dra.': 'Dra.',
    'prof': 'Prof.',
    'prof.': 'Prof.',
    'haji': 'H.',
    'hajjah': 'Hj.',
  };

  const nameWords = namePart.split(' ').filter(Boolean);
  const formattedNameWords = nameWords.map((word) => {
    const lowerWord = word.toLowerCase();
    
    // check front title dict
    if (frontTitlesDict[lowerWord]) {
      return frontTitlesDict[lowerWord];
    }
    if (frontTitlesDict[lowerWord + '.']) {
      return frontTitlesDict[lowerWord + '.'];
    }
    
    // Doctor (Dr.) vs Medical Doctor (dr.)
    if (lowerWord === 'dr' || lowerWord === 'dr.') {
      // If the original used lowercase, or starts with lower 'dr', treat as medical doctor 'dr.'
      if (word.startsWith('dr')) {
        return 'dr.';
      } else {
        return 'Dr.';
      }
    }
    
    // Default capitalize first letter, keep other letters lowercase (Title Case)
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
  
  const finalNamePart = formattedNameWords.join(' ');
  
  // Format back degrees (suffixes)
  const formattedBackDegrees = backDegrees.map(deg => {
    let cleanDeg = deg.replace(/,/g, '').trim();
    const lowerDegClean = cleanDeg.toLowerCase().replace(/\./g, '');
    
    const mapped = degreeMap[cleanDeg.toLowerCase()] || degreeMap[lowerDegClean];
    if (mapped) {
      return mapped;
    }
    
    // Fallback: format parts separated by dots
    if (cleanDeg.includes('.')) {
      const parts = cleanDeg.split('.').map(p => {
        if (!p) return '';
        if (p.toLowerCase() === 'sp') return 'Sp';
        return p.toUpperCase();
      });
      return parts.filter(Boolean).join('.') + (cleanDeg.endsWith('.') ? '' : '.');
    }
    
    // Capitalize acronyms fallback
    if (cleanDeg.length >= 2) {
      return cleanDeg.toUpperCase() + '.';
    }
    
    return cleanDeg;
  });
  
  if (formattedBackDegrees.length > 0) {
    const uniqueDegrees: string[] = [];
    formattedBackDegrees.forEach(d => {
      if (d && !uniqueDegrees.includes(d)) {
        uniqueDegrees.push(d);
      }
    });
    return `${finalNamePart}, ${uniqueDegrees.join(', ')}`;
  }
  
  return finalNamePart;
}
