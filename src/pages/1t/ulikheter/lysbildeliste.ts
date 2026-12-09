import { ANDREGRAD_STEG, Andregrad } from './lysbilder/Andregrad';
import { FORSTEGRAD_STEG, Forstegrad } from './lysbilder/Forstegrad';
import { FORTEGN_STEG, Fortegnslinjer } from './lysbilder/Fortegnslinjer';
import { Oppsummering } from './lysbilder/Oppsummering';
import { OvSelv } from './lysbilder/OvSelv';
import { RASJONAL_STEG, Rasjonal } from './lysbilder/Rasjonal';
import { SnuTegnet } from './lysbilder/SnuTegnet';
import { TITTEL_STEG, Tittel } from './lysbilder/Tittel';
import { TREDJEGRAD_STEG, Tredjegrad } from './lysbilder/Tredjegrad';
import type { Lysbilde } from '../../../presentasjon/ui';

export const LYSBILDER: Lysbilde[] = [
  {
    tittel: 'Ulikheter',
    steg: TITTEL_STEG,
    C: Tittel,
    notat: 'La elevene foreslå x-verdier før du drar. Spør: er x = 3 med? Hvorfor ikke? Vis så løsningen på tallinja.',
  },
  {
    tittel: 'Snu tegnet',
    steg: 0,
    C: SnuTegnet,
    notat:
      'Dra fra 3 og nedover. La elevene si hvilket tegn som kommer før du slipper. Hva skjer ved 0? Koble til speiling om 0.',
  },
  {
    tittel: 'Første grad',
    steg: FORSTEGRAD_STEG,
    C: Forstegrad,
    notat:
      'Spør før steg 2: hva skjer med tegnet? Alternativ: samle x på høyre side (12 ≥ 3x) og slipp å dele på negativt tall. Steg 4 kobler til skjæringspunkter.',
  },
  {
    tittel: 'Fortegnslinjer',
    steg: FORTEGN_STEG,
    C: Fortegnslinjer,
    notat:
      'Spør: hva er fortegnet til (x + 1) når x = −5? Når x = 0? La elevene gjette produktlinja før du viser den. Grafen bekrefter.',
  },
  {
    tittel: 'Andre grad',
    steg: ANDREGRAD_STEG,
    C: Andregrad,
    notat:
      'Hvorfor 0 på én side? Fordi fortegnslinjene bare forteller når noe er positivt eller negativt. Spør hvorfor −4 og 2 er med.',
  },
  {
    tittel: 'Flere faktorer',
    steg: TREDJEGRAD_STEG,
    C: Tredjegrad,
    notat:
      'Vanlig feil: dele på x og få x² − x ≥ 6. Da mister vi x = 0 og hele intervallet [−2 , 0]. Sjekk gjerne x = −1: −1 − 1 = −2 ≥ −6 ✓.',
  },
  {
    tittel: 'Rasjonale ulikheter',
    steg: RASJONAL_STEG,
    C: Rasjonal,
    notat:
      'Vis gjerne feilen: gang med (x − 1) og få x ≤ 5. Sjekk x = 0: 3/(−1) = −3, som ikke er ≥ 2. Bruddpunktet markeres med ×.',
  },
  {
    tittel: 'Øv selv',
    steg: 0,
    C: OvSelv,
    notat: 'Elevene kan øve på egne maskiner. Tre nivåer: første grad, andre grad og rasjonale ulikheter.',
  },
  {
    tittel: 'Oppsummering',
    steg: 0,
    C: Oppsummering,
    notat: 'Exit ticket: Løs x² − x > 6. (Svar: (x + 2)(x − 3) > 0, x ∈ ⟨← , −2⟩ ∪ ⟨3 , →⟩.)',
  },
];
