import { BEVIS_STEG, Bevis } from './lysbilder/Bevis';
import {
  EKS1_STEG,
  EKS2_STEG,
  EKS3_STEG,
  EKS4_STEG,
  EksempelNuller,
  EksempelOpp,
  EksempelRest,
  EksempelTredje,
} from './lysbilder/Eksempler';
import { EksempelFaktor, FAKTOR_STEG } from './lysbilder/EksempelFaktor';
import { FRA_TALL_STEG, FraTall } from './lysbilder/FraTall';
import { Fremgangsmate } from './lysbilder/Fremgangsmate';
import { MONSTER_STEG, Monster } from './lysbilder/Monster';
import { Oppsummering } from './lysbilder/Oppsummering';
import { OvSelv } from './lysbilder/OvSelv';
import { PROV_STEG, ProvSelv } from './lysbilder/ProvSelv';
import { Setningen } from './lysbilder/Setningen';
import { Tittel } from './lysbilder/Tittel';
import { FEIL_STEG, VanligeFeil } from './lysbilder/VanligeFeil';
import type { Lysbilde } from '../../../presentasjon/ui';

export const LYSBILDER: Lysbilde[] = [
  {
    tittel: 'Polynomdivisjon',
    steg: 0,
    C: Tittel,
    notat: 'Spør: Hva minner oppstillingen om? (Divisjon med tall for hånd.) Ikke forklar stegene ennå.',
  },
  {
    tittel: 'Fra tall til polynomer',
    steg: FRA_TALL_STEG,
    C: FraTall,
    notat:
      'Repeter ordene dividend, divisor, kvotient og rest. La elevene gange ut (x + 4)(x + 3) selv før steg 2. Koble «faktor» til nullpunktsfaktorisering.',
  },
  {
    tittel: 'Fremgangsmåte',
    steg: 0,
    C: Fremgangsmate,
    notat: 'Tre verb: del, gang, trekk fra. Pek på at vi stopper når graden til det som står igjen er lavere enn divisoren.',
  },
  {
    tittel: 'Eksempel 1: går opp',
    steg: EKS1_STEG,
    C: EksempelOpp,
    notat:
      'Spør klassen før hvert steg: Hva gjør vi nå? Stopp ved trekk fra: 2x − (−3x) = 5x er der de fleste feilene skjer.',
  },
  {
    tittel: 'Eksempel 2: tredjegrad',
    steg: EKS2_STEG,
    C: EksempelTredje,
    notat:
      'Samme tre steg, bare én runde til. Etter divisjonen: faktoriser kvotienten med abc-formelen. Poenget: en kjent faktor gjør tredjegrad til andregrad.',
  },
  {
    tittel: 'Eksempel 3: med rest',
    steg: EKS3_STEG,
    C: EksempelRest,
    notat: 'Sammenlign med 47 : 5 = 9 rest 2. Spør hvorfor vi stopper ved 3: kan 3 deles på x?',
  },
  {
    tittel: 'Eksempel 4: ledd mangler',
    steg: EKS4_STEG,
    C: EksempelNuller,
    notat: 'Hva skjer om vi glemmer 0x²? La elevene prøve uten først hvis det er tid.',
  },
  {
    tittel: 'Ser du et mønster?',
    steg: MONSTER_STEG,
    C: Monster,
    notat:
      'La elevene regne ut P(a) for hver rad i par før du viser svaret. Spør etter rad 2: Er det tilfeldig? Konklusjonen kommer i siste steg.',
  },
  {
    tittel: 'Nullpunktsetningen',
    steg: 0,
    C: Setningen,
    notat:
      'Polynom A har nullpunkter −1, 1 og 3, B har −2, −1 og 2, C har ingen heltallige. Spør: Hvor ligger punktet når divisjonen går opp?',
  },
  {
    tittel: 'Hvorfor stemmer det?',
    steg: BEVIS_STEG,
    C: Bevis,
    notat: 'Beviset er kort. Poenget i steg 3: (a − a) = 0 tar bort hele kvotienten, uansett hva den er.',
  },
  {
    tittel: 'Eksempel 5: finn en faktor',
    steg: FAKTOR_STEG,
    C: EksempelFaktor,
    notat:
      'Spør før steg 1: Hvilke tall er lurt å prøve? Vis gjerne at P(−1) ≠ 0. Koble til andregradslikninger: nå kan vi løse x³ − 2x² − 5x + 6 = 0.',
  },
  {
    tittel: 'Vanlige feil',
    steg: FEIL_STEG,
    C: VanligeFeil,
    notat: 'Vis feilen, la elevene diskutere i par i 30 sekunder, og vis så riktig svar.',
  },
  {
    tittel: 'Prøv selv',
    steg: PROV_STEG,
    C: ProvSelv,
    notat: 'Gi 6–8 minutter i par. c og d skal løses uten divisjon.',
  },
  {
    tittel: 'Øv selv',
    steg: 0,
    C: OvSelv,
    notat: 'Elevene kan øve på egne maskiner. Fire nivåer: går opp, med rest, tredjegrad og nullpunktsetningen.',
  },
  {
    tittel: 'Oppsummering',
    steg: 0,
    C: Oppsummering,
    notat: 'Exit ticket: Er (x − 2) en faktor i x³ − x² − x − 2? Divider. (Svar: ja, P(2) = 0, og kvotienten er x² + x + 1.)',
  },
];
