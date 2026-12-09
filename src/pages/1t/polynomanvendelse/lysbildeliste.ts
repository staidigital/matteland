import { EksempelForkort, FORKORT_STEG } from './lysbilder/EksempelForkort';
import { Forkorting } from './lysbilder/Forkorting';
import { LIKNING_STEG, Likning } from './lysbilder/Likning';
import { Oppsummering } from './lysbilder/Oppsummering';
import { OvSelv } from './lysbilder/OvSelv';
import { Tittel } from './lysbilder/Tittel';
import type { Lysbilde } from '../../../presentasjon/ui';

export const LYSBILDER: Lysbilde[] = [
  {
    tittel: 'Anvendelse av polynomdivisjon',
    steg: 0,
    C: Tittel,
    notat: 'Spør: Hvordan ville dere løst likningen til venstre? La elevene oppdage at abc-formelen ikke holder.',
  },
  {
    tittel: 'Løse likninger av tredje grad',
    steg: LIKNING_STEG,
    C: Likning,
    notat:
      'Spør før steg 2: Hvilke tall er lurt å prøve? La elevene regne P(1) og P(2) selv. Steg 5: løsningene er der grafen krysser x-aksen.',
  },
  {
    tittel: 'Forkorte rasjonale uttrykk',
    steg: 0,
    C: Forkorting,
    notat:
      'Start med tallene: hvorfor kan vi stryke 8 i 24/16, men ikke 4 i (6 + 4)/(2 + 4)? Koble felles nullpunkt til nullpunktsetningen fra forrige økt.',
  },
  {
    tittel: 'Eksempel: forkorting',
    steg: FORKORT_STEG,
    C: EksempelForkort,
    notat: 'Spør hvorfor x ≠ 3 må stå med selv om faktoren er strøket. Steg 5 viser et uttrykk som ikke kan forkortes.',
  },
  {
    tittel: 'Øv selv',
    steg: 0,
    C: OvSelv,
    notat: 'Elevene kan øve på egne maskiner. To nivåer: løse tredjegradslikninger og forkorte.',
  },
  {
    tittel: 'Oppsummering',
    steg: 0,
    C: Oppsummering,
    notat:
      'Exit ticket: Løs x³ + x² = 4x + 4. (Svar: x = −2, −1, 2.) Kan (x³ − 4x)/(x − 2) forkortes? (Ja: x² + 2x, x ≠ 2.)',
  },
];
