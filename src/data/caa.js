// Copied from the public register at https://caa.gov.in/Antibiotic on 26 December 2026.
// Only entries whose registered name matches a catalogue product exactly are linked to that product.
const a = '13 March 2028', b = '20 October 2029';
export const register = [
  ['min-power', 'MIN POWER', 'CAA/MAR2023/FA/04535', a], ['min-forte', 'MINFORTE', 'CAA/MAR2023/FA/04538', a],
  ['marine-mix', 'MARINE MIX', 'CAA/OCT 2024/MIN/06274', b], ['amsol', 'AMSOL', 'CAA/MAR2023/PRO/04540', a],
  ['active-pro', 'ACTIVE PRO', 'CAA/MAR2023/PRO/04541', a], ['eco-power', 'ECO POWER', 'CAA/MAR2023/PRO/04531', a],
  ['star-ps', 'STAR-PS', 'CAA/MAR2023/PRO/04544', a], ['toxi-flush-d', 'TOXI FLUSH-D', 'CAA/MAR2023/PRO/04543', a],
  ['hepano-guard', 'HEPANO GUARD', 'CAA/MAR2023/PRO/04533', a], ['nutrimin-plus', 'NUTRIMIN PLUS', 'CAA/MAR2023/FA/04536', a],
  ['gut-shield', 'GUT SHIELD', 'CAA/OCT 2024/FA/06276', b], ['nutri-c', 'NUTRI C', 'CAA/OCT 2024/FA/06275', b],
  ['super-gel', 'SUPERGEL', 'CAA/MAR2023/FA/04545', a], ['zeolite-pro', 'ZEOLITEPRO', 'CAA/MAR2023/CHEM/04532', a],
  ['odo-guard', 'ODO GUARD', 'CAA/MAR2023/PRO/04534', a], ['rich-earth', 'RICH EARTH', 'CAA/MAR2023/CHEM/04547', a],
  ['active-soft', 'ACTIVE SOFT', 'CAA/MAR2023/CHEM/04542', a], ['snail-off', 'SNAIL OFF', 'CAA/OCT 2024/CHEM/06277', b],
  ['santreat', 'SAN TREAT', 'CAA/JAN2023/DIS/04546', a], [null, 'STARDIN', 'CAA/MAR2023/DIS/04539', a],
].map(([slug, name, no, until]) => ({ slug, name, no, until }));
export const caaFor = (slug) => register.find((r) => r.slug === slug) || null;
