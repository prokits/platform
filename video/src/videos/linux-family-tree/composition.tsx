/*
    0..599   The first kernel, manual, C rewrite and editions.
             F-U03, F-U26, F-U15, F-U22, F-U23
  600..1019  Berkeley's extensions and the commercial line. F-U22, F-U27, F-U28
 1020..1559  Ideas travel without a code branch. GNU tools surround Linux.
             F-G01, F-G02, F-G06, F-L09, F-L01, F-L04, F-L02
 1560..1889  The free BSDs and Mac OS X. F-U29, F-U30, F-U31
 1890..2279  Distributions and Android. F-D10, F-D01, F-D02, F-D06, F-D07, F-L38
 2280..2699  The whole tree and the course machine. F-G08, F-C05 and
             lab-environment.md (the lab uses Debian 12's 32-bit kernel).
*/
import { useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CaptionBand,
  enter,
  Lettering,
  MachineRoom,
  Place,
  ramp,
  room as c,
  show,
} from "../../kit";
import {
  att,
  Bud,
  gnu,
  Gull,
  Leaf,
  linux,
  other,
  Stem,
  Tag,
  TimeAxis,
  ToolRing,
} from "./tree";
import cues from "./captions.json";

type Shot = { f: number };
function Editions({ f }: Shot) {
  const close = 1 - ramp(f, 143, 212);
  return (
    <g
      transform={`translate(${292 + 668 * close} ${470 - 36 * close}) scale(${1 + 0.34 * close}) translate(-292 -470)`}
    >
      <Stem
        d="M127 661C136 512 268 477 431 481"
        width={68}
        grow={ramp(f, 6, 94)}
      />
      <Stem
        d="M428 481C665 492 726 378 940 452"
        width={55}
        grow={ramp(f, 245, 350)}
      />
      <Stem
        d="M939 452C1170 544 1254 428 1420 447S1625 530 1761 441"
        width={46}
        grow={ramp(f, 393, 551)}
      />
      <Stem d="M456 481Q606 468 620 311" grow={ramp(f, 299, 354)} width={38} />
      <Stem d="M818 433Q834 620 981 615" grow={ramp(f, 393, 443)} width={38} />
      <Stem
        d="M1176 481Q1297 435 1284 293"
        grow={ramp(f, 474, 513)}
        width={36}
      />
      <Stem
        d="M1479 458Q1507 618 1650 610"
        grow={ramp(f, 530, 567)}
        width={36}
      />
      <Bud
        x={294}
        y={412}
        angle={-75}
        size={0.99}
        progress={enter(f, 67, 23)}
      />
      <Bud x={645} y={452} angle={57} progress={enter(f, 334, 19)} />
      <Leaf x={1065} y={473} progress={enter(f, 440)} />
      <Bud x={1710} y={466} angle={-55} progress={enter(f, 540)} />
      <Tag
        x={292}
        y={470}
        w={304}
        name="Unix"
        note="PDP-7, 1969"
        progress={enter(f, 71, 24)}
      />
      <Tag
        x={617}
        y={307}
        w={363}
        name="First Edition"
        note="1971"
        progress={enter(f, 337)}
      />
      <Tag
        x={925}
        y={610}
        w={366}
        name="Kernel in C"
        note="1973"
        progress={enter(f, 431)}
      />
      <Tag
        x={1277}
        y={300}
        w={368}
        name="Sixth Edition"
        note="1975"
        progress={enter(f, 498)}
      />
      <Tag
        x={1607}
        y={610}
        w={409}
        name="Seventh Edition"
        note="1979"
        progress={enter(f, 547)}
      />
    </g>
  );
}

function Fork({ f }: Shot) {
  return (
    <>
      <Stem d="M119 509Q330 477 515 489" width={66} />
      <Stem d="M415 484C612 481 547 303 772 303" grow={ramp(f, 612, 699)} />
      <Stem
        d="M770 303C1004 303 997 415 1195 376Q1440 315 1661 311"
        grow={ramp(f, 737, 869)}
      />
      <Stem
        d="M475 490C816 458 758 655 1120 612S1464 568 1712 616"
        colour={att}
        grow={ramp(f, 900, 967)}
      />
      <Bud x={533} y={450} angle={-104} progress={enter(f, 645)} />
      <Bud x={1283} y={359} angle={-43} progress={enter(f, 819)} />
      <Bud x={1348} y={588} angle={33} colour={att} progress={enter(f, 945)} />
      <Tag x={261} y={500} w={336} name="Unix" note="Version 6" />
      <Tag
        x={740}
        y={302}
        w={296}
        name="1BSD"
        note="1978"
        progress={enter(f, 680)}
      />
      <Tag
        x={1120}
        y={379}
        w={339}
        name="2BSD"
        note="vi and csh"
        progress={enter(f, 788)}
      />
      <Tag
        x={1600}
        y={309}
        w={376}
        name="4.2BSD"
        note="TCP/IP, 1983"
        progress={enter(f, 856)}
      />
      <Tag
        x={960}
        y={613}
        w={364}
        name="System III"
        note="AT&T"
        colour={att}
        progress={enter(f, 925)}
      />
      <Tag
        x={1600}
        y={605}
        w={380}
        name="System V"
        note="AT&T, 1983"
        colour={att}
        progress={enter(f, 963)}
      />
    </>
  );
}

function NewSeeds({ f }: Shot) {
  const flight = ramp(f, 1028, 1098);
  return (
    <>
      <Stem d="M107 577C166 452 256 463 414 450" width={53} />
      <Bud x={382} y={449} angle={-20} />
      <Tag x={286} y={457} w={240} name="Unix" />
      <Place
        x={403 + 344 * flight}
        y={377 - 104 * Math.sin(flight * Math.PI)}
        progress={show(f, 1028, 1102, 12)}
      >
        <Leaf x={-44} y={0} angle={35} size={1.1} />
        <Lettering x={0} y={78} size={40} style="title" colour={c.cyan}>
          Ideas
        </Lettering>
      </Place>
      <ToolRing f={f} />
      <Stem
        d="M1489 624Q1550 481 1670 471"
        width={40}
        colour={other}
        grow={ramp(f, 1212, 1264)}
      />
      <Bud
        x={1615}
        y={482}
        colour={other}
        angle={-55}
        progress={enter(f, 1250)}
      />
      <Tag
        x={1557}
        y={528}
        w={311}
        name="MINIX"
        note="1987"
        colour={other}
        progress={enter(f, 1254)}
      />
    </>
  );
}

function Bsd({ f }: Shot) {
  return (
    <>
      <Stem d="M109 413Q269 367 504 345T687 340" width={52} />
      <Stem d="M504 345Q695 479 958 479" grow={ramp(f, 1649, 1699)} />
      <Stem d="M680 335Q746 215 974 235" grow={ramp(f, 1571, 1615)} />
      <Stem
        d="M287 410C402 698 783 625 1188 635Q1487 633 1686 449"
        grow={ramp(f, 1742, 1816)}
      />
      <Stem
        d="M1427 273Q1482 442 1655 433"
        colour={other}
        grow={ramp(f, 1816, 1845)}
        width={31}
      />
      <Bud x={742} y={303} angle={44} size={0.73} />
      <Bud x={1251} y={631} angle={-56} progress={enter(f, 1798)} />
      <Tag x={229} y={406} w={230} name="BSD" />
      <Tag x={578} y={347} w={279} name="386BSD" />
      <Tag
        x={985}
        y={246}
        w={330}
        name="NetBSD"
        note="1993"
        progress={enter(f, 1603)}
      />
      <Tag
        x={985}
        y={471}
        w={330}
        name="FreeBSD"
        note="1993"
        progress={enter(f, 1686)}
      />
      <Tag
        x={1430}
        y={270}
        w={350}
        colour={other}
        name="NeXTSTEP"
        progress={enter(f, 1760)}
      />
      <Tag
        x={1619}
        y={445}
        w={363}
        name="Mac OS X"
        note="2001"
        progress={enter(f, 1839)}
      />
    </>
  );
}
function Distributions({ f }: Shot) {
  return (
    <>
      <Stem d="M132 423C328 395 394 517 592 496" width={55} colour={linux} />
      <Stem d="M143 647Q365 654 460 480" width={43} colour={gnu} />
      <Stem
        d="M543 498Q697 292 870 300T1314 292"
        colour={linux}
        grow={ramp(f, 1893, 1960)}
      />
      <Stem
        d="M544 499Q912 487 1144 501"
        colour={linux}
        grow={ramp(f, 1989, 2020)}
      />
      <Stem
        d="M631 497Q749 653 893 644"
        colour={linux}
        grow={ramp(f, 2036, 2063)}
      />
      <Stem
        d="M1087 506Q1334 535 1613 638"
        colour={linux}
        grow={ramp(f, 2096, 2145)}
      />
      <Stem
        d="M284 429C343 150 588 199 1225 195Q1639 185 1657 365"
        colour={linux}
        width={31}
        grow={ramp(f, 2175, 2227)}
      />
      <Bud x={544} y={494} colour={linux} angle={74} size={0.82} />
      <Tag x={238} y={414} w={261} name="Linux" colour={linux} />
      <Tag x={238} y={644} w={227} name="GNU" colour={gnu} />
      <Tag
        x={727}
        y={331}
        w={237}
        name="SLS"
        note="1992"
        colour={linux}
        progress={enter(f, 1915)}
      />
      <Tag
        x={1205}
        y={294}
        w={353}
        name="Slackware"
        colour={linux}
        progress={enter(f, 1950)}
      />
      <Tag
        x={1093}
        y={500}
        w={310}
        name="Debian"
        note="1993"
        colour={linux}
        progress={enter(f, 2013)}
      />
      <Tag
        x={814}
        y={646}
        w={388}
        size={44}
        name="Red Hat Linux"
        note="1995"
        colour={linux}
        progress={enter(f, 2052)}
      />
      <Tag
        x={1604}
        y={623}
        w={326}
        name="Ubuntu"
        note="2004"
        colour={linux}
        progress={enter(f, 2135)}
      />
      <Tag
        x={1651}
        y={361}
        w={330}
        name="Android"
        note="Phone, 2008"
        colour={linux}
        progress={enter(f, 2217)}
      />
    </>
  );
}

// The overview retains the main forks. Labels on side shoots recede together.
function Overview({ f }: Shot) {
  const dim = 1 - 0.77 * ramp(f, 2331, 2382);
  const delivery = ramp(f, 2468, 2531);
  return (
    <>
      <g opacity={dim}>
        <Stem d="M120 317Q250 282 464 297Q664 322 920 382" width={38} />
        <Stem d="M545 297Q740 206 929 226" width={28} />
        <Stem d="M530 297C746 307 1013 304 1284 277" width={29} />
        <Stem d="M260 301Q314 454 435 447" colour={att} width={32} />
        <Stem d="M625 411Q628 456 586 470" colour={other} width={23} />
        <Stem
          d="M829 544C1152 424 1353 431 1644 259"
          width={28}
          colour={linux}
        />
        <Stem d="M970 582Q999 663 1100 705" width={24} colour={linux} />
        <Stem d="M951 588Q922 707 758 700" width={24} colour={linux} />
        <Stem d="M1095 572Q1225 449 1407 455" width={31} colour={linux} />
        <Tag x={213} y={301} w={202} name="Unix" size={43} />
        <Tag x={490} y={288} w={175} name="BSD" size={43} />
        <Tag x={869} y={225} w={250} name="NetBSD" size={40} />
        <Tag x={901} y={380} w={264} name="FreeBSD" size={40} />
        <Tag x={1263} y={264} w={283} name="Mac OS X" size={40} />
        <Tag x={378} y={447} w={263} name="System V" size={40} colour={att} />
        <Tag x={620} y={419} w={210} name="MINIX" size={36} colour={other} />
        <Tag x={1661} y={251} w={280} name="Android" size={42} colour={linux} />
        <Tag
          x={786}
          y={695}
          w={269}
          name="Slackware"
          size={39}
          colour={linux}
        />
        <Tag x={1090} y={697} w={255} name="Red Hat" size={39} colour={linux} />
        <Tag x={1430} y={455} w={232} name="Ubuntu" size={39} colour={linux} />
      </g>
      <Stem d="M450 633Q631 650 935 579" colour={gnu} width={40} />
      <Stem d="M742 537C863 531 950 603 1103 568" colour={linux} width={42} />
      <Stem
        d="M1096 569Q1412 532 1670 572"
        colour={linux}
        width={42}
        grow={delivery}
      />
      <Tag x={555} y={631} w={198} name="GNU" colour={gnu} size={46} />
      <Tag x={798} y={535} w={221} name="Linux" colour={linux} size={45} />
      <Tag x={1100} y={566} w={253} name="Debian" colour={linux} size={45} />
      <Tag
        x={1392}
        y={563}
        w={276}
        name="Debian 13"
        colour={linux}
        size={44}
        progress={enter(f, 2503, 19)}
      />
      <Gull progress={enter(f, 2565, 29)} />
    </>
  );
}

function Family() {
  const f = useCurrentFrame();
  const [first, last, scene] =
    f < 600
      ? [1969, 1979, <Editions f={f} />]
      : f < 1020
        ? [1975, 1983, <Fork f={f} />]
        : f < 1560
          ? [1983, 1991, <NewSeeds f={f} />]
          : f < 1890
            ? [1991, 2001, <Bsd f={f} />]
            : f < 2280
              ? [1991, 2008, <Distributions f={f} />]
              : [1969, 2026, <Overview f={f} />];
  return (
    <MachineRoom title="The Unix and Linux family tree">
      <Lettering
        x={1818}
        y={81}
        size={49}
        style="body"
        colour={c.secondary}
        align="end"
      >
        {first} to {last}
      </Lettering>
      {scene}
      <TimeAxis start={first} end={last} />
      <CaptionBand frame={f} cues={cues} code={["gull"]} />
    </MachineRoom>
  );
}
export default {
  component: Family,
  durationInFrames: 2700,
  poster: 2320,
} satisfies Film;
