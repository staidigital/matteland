import { ADDISJON_STEG, Addisjon } from './lysbilder/Addisjon';
import { Grafisk } from './lysbilder/Grafisk';
import { IKKE_LINEAER_STEG, IkkeLineaer } from './lysbilder/IkkeLineaer';
import { INGEN_STEG, IngenUendelig } from './lysbilder/IngenUendelig';
import { INNSETTING_STEG, Innsetting } from './lysbilder/Innsetting';
import { Oppsummering } from './lysbilder/Oppsummering';
import { OvSelv } from './lysbilder/OvSelv';
import { TEKST_STEG, Tekstoppgave } from './lysbilder/Tekstoppgave';
import { TITTEL_STEG, Tittel } from './lysbilder/Tittel';
import type { Lysbilde } from '../../../presentasjon/ui';

export const LYSBILDER: Lysbilde[] = [
  {
    tittel: 'Likningssystemer',
    steg: TITTEL_STEG,
    C: Tittel,
    notat:
      'La elevene foreslå tallpar før du viser linja. Poenget: én likning med to ukjente er ikke nok. Spør etter steg 2: finnes det et par som passer i begge?',
  },
  {
    tittel: 'Grafisk løsning',
    steg: 0,
    C: Grafisk,
    notat:
      'La elevene få a og b til å gi ingen løsning og uendelig mange løsninger. Spør: hvorfor ingen løsning når stigningstallene er like? (a = 2, b = −1 gir samme linje.)',
  },
  {
    tittel: 'Innsettingsmetoden',
    steg: INNSETTING_STEG,
    C: Innsetting,
    notat:
      'Spør før steg 1: hvilken variabel er lettest å få alene? Pek på parentesen i steg 2, det er der fortegnsfeilene skjer. Koble til f(x) = g(x) fra skjæringspunkter.',
  },
  {
    tittel: 'Addisjonsmetoden',
    steg: ADDISJON_STEG,
    C: Addisjon,
    notat:
      'Spør: hva må vi gange med for at y skal forsvinne? Kunne vi i stedet fått x til å forsvinne? (Gang med 5 og −3.) Vanlig feil: glemmer å gange høyresiden.',
  },
  {
    tittel: 'Ingen eller uendelig mange',
    steg: INGEN_STEG,
    C: IngenUendelig,
    notat: 'Koble til lysbilde 2: parallelle linjer og samme linje. Spør hva 0 = −5 betyr i ord.',
  },
  {
    tittel: 'Ikke-lineære systemer',
    steg: IKKE_LINEAER_STEG,
    C: IkkeLineaer,
    notat:
      'Spør: hvorfor kan vi få to løsninger nå? Flytt linja i tankene: når blir det én eller ingen? Finn y i den lineære likningen, det er minst regning.',
  },
  {
    tittel: 'Fra tekst til likningssystem',
    steg: TEKST_STEG,
    C: Tekstoppgave,
    notat:
      'Problemløsing: hva er ukjent, én likning per opplysning, løs, se tilbake. Spør om svaret er rimelig: må være hele tall mellom 0 og 120.',
  },
  {
    tittel: 'Øv selv',
    steg: 0,
    C: OvSelv,
    notat: 'Elevene kan øve på egne maskiner. Tre nivåer: innsetting, addisjon og antall løsninger.',
  },
  {
    tittel: 'Oppsummering',
    steg: 0,
    C: Oppsummering,
    notat:
      'Exit ticket: Løs [2x + y = 7, x − 3y = 7] med valgfri metode. (Svar: x = 4, y = −1.) Hvor mange løsninger har [x + y = 2, 2x + 2y = 5]? (Ingen.)',
  },
];
