import type { Content } from './types'
import ar from './ar'

const FB = 'https://www.facebook.com/JehazOMDW'
const [mardoom, misrata, zawiya, batin] = ar.projects.items

const en: Content = {
  locale: 'en',
  dir: 'ltr',
  brand: {
    line1: 'Executive Board',
    line2: 'for Drilling & Maintenance of Water Wells',
    full: 'Executive Board for Drilling and Maintenance of Water Wells',
  },
  skip: 'Skip to content',
  nav: [
    { id: 'about', label: 'About', hint: 'Who we are' },
    { id: 'services', label: 'Services', hint: 'Drilling, repair, testing' },
    { id: 'projects', label: 'Projects', hint: 'Work across towns' },
    { id: 'process', label: 'How we work', hint: 'From request to water' },
    { id: 'contact', label: 'Contact', hint: 'Phone and email' },
  ],
  ui: {
    menu: 'Menu',
    close: 'Close',
    switchLang: 'العربية',
    switchLangHref: '/',
    switchLangCode: 'ar',
    themeToDark: 'Switch to dark mode',
    themeToLight: 'Switch to light mode',
    headerCta: 'Our projects',
    homeLabel: 'Home',
    external: 'opens in a new tab',
    backToTop: 'Back to top',
    swipeHint: 'Swipe to see more projects',
  },
  hero: {
    titleBefore: 'We drill and repair wells so',
    titleAccent: 'water',
    titleAfter: 'returns to Libya’s towns.',
    lead: 'A Libyan government body based in Tripoli. We drill water wells, repair them and fit their pumps as part of the “Return of Life” project.',
    primary: 'Explore our projects',
    secondary: 'Contact us',
    placesLabel: 'Where we work',
    places: ['Zawiya', 'Misrata', 'Al-Mardoom', 'Batin Al-Jabal'],
    photoAlts: {
      worker: 'Board technician in a hard hat beside drilling equipment',
      water: 'Water gushing from a well pipe after start-up',
      rig: 'Steel drilling tower beside a rocky hill',
    },
  },
  about: {
    label: 'About',
    statement:
      'The Executive Board for Drilling and Maintenance of Water Wells is a Libyan government body. We drill new wells, bring stopped wells back into service and follow them in the field until water reaches people.',
    accentWord: 'water',
    cells: [
      {
        title: 'Across several towns',
        body: 'Our work reaches Zawiya, Misrata, Al-Mardoom and Batin Al-Jabal, coordinated with their municipal councils.',
      },
      {
        title: 'Followed in the field',
        body: 'Our technical, administrative and finance departments visit well sites to check progress on the ground.',
      },
      {
        title: 'Part of “Return of Life”',
        body: 'Our projects belong to the “Return of Life” programme, which brings water back to the areas that need it.',
      },
    ],
  },
  services: {
    label: 'Services',
    titleBefore: 'From drilling a well to',
    titleAccent: 'testing',
    titleAfter: 'its water.',
    intro: '4 kinds of work that appear across the Board’s published projects.',
    items: [
      {
        title: 'Well drilling',
        body: 'We drill new wells and follow each stage on site. In Zawiya, sites include the new civic complex, the old quarter, the University of Zawiya complex and the Abu Shmata district.',
        tags: ['Zawiya', 'Batin Al-Jabal'],
      },
      {
        title: 'Well repair and restart',
        body: 'Technical teams fix faults and raise a well’s efficiency until it is ready to run again, as at the Al-Amoud spring well in Al-Mardoom after years out of service.',
        tags: ['Al-Mardoom'],
      },
      {
        title: 'Submersible pump installation',
        body: 'We install submersible pumps to make supply more efficient and steady, as at 7 sites in Misrata.',
        tags: ['Misrata'],
      },
      {
        title: 'Water analysis',
        body: 'A water-analysis laboratory fitted with specialist equipment, whose staff are trained to run tests to recognised scientific standards.',
        tags: ['Water lab'],
      },
    ],
  },
  projects: {
    label: 'Projects',
    titleBefore: 'Wells working',
    titleAccent: 'today',
    titleAfter: 'in Libyan towns.',
    intro: 'The Board’s latest published work, each with a link to the original post.',
    items: [
      {
        ...mardoom,
        kind: 'Repair',
        title: 'Al-Amoud spring well repair',
        place: 'Al-Mardoom municipality',
        summary:
          'Repairs began after the well had been out of service for many years. Technical teams are fixing its faults and raising its efficiency so it can run again.',
        photos: [
          { src: '/images/field-tripod.jpg', alt: 'Tripod hoist over the well, standing in water' },
          { src: '/images/field-team.jpg', alt: 'Two technicians working in water around the well' },
          { src: '/images/field-pump.jpg', alt: 'Yellow mobile pump beside the well site' },
          { src: '/images/field-drill.jpg', alt: 'Technician using a drill next to the well pipe' },
          { src: '/images/field-valve.jpg', alt: 'Technician fitting a valve on the water line' },
          { src: '/images/field-casing.jpg', alt: 'Steel casing being fixed over the well head' },
        ],
        sourceLabel: 'Post on Facebook',
      },
      {
        ...misrata,
        kind: 'Submersible pumps',
        title: 'Submersible pump installation',
        place: 'Misrata, Central Region',
        summary: 'Ongoing work to install submersible pumps at 7 sites, making the wells more efficient and keeping water flowing.',
        sitesLabel: 'Sites',
        sites: [
          { name: 'Shuhada Al-Dafniya' },
          { name: 'Near Al-Ansari Mosque' },
          { name: 'Near Al-Uwaikis Mosque' },
          { name: 'Intermediate Institute of Mechanical Trades' },
          { name: 'Near Rahuma Mosque' },
          { name: 'Al-Karareem (2)' },
          { name: 'Zurayq Reservoir' },
        ],
        sourceLabel: 'Video on Facebook',
      },
      {
        ...zawiya,
        kind: 'Drilling',
        title: 'Zawiya wells',
        place: 'Zawiya',
        summary: 'An inspection tour by the drilling department of completed wells, wells under way and planned sites, checking each stage of the work.',
        sitesLabel: 'Wells and their numbers',
        sites: [
          { name: 'Zawiya Central, new civic complex', code: zawiya.sites![0].code },
          { name: 'Zawiya Centre, old quarter', code: zawiya.sites![1].code },
          { name: 'University of Zawiya complex (1)', code: zawiya.sites![2].code },
          { name: 'Zawiya West, Abu Shmata district', code: zawiya.sites![3].code },
        ],
        sourceLabel: 'Video on Facebook',
      },
      {
        ...batin,
        kind: 'Field follow-up',
        title: 'Batin Al-Jabal wells follow-up',
        place: 'Batin Al-Jabal municipality',
        summary:
          'A field visit by the technical, administrative and finance departments and office managers to wells the Board has completed, reviewing their condition and progress.',
        sourceLabel: 'Video on Facebook',
      },
    ],
  },
  process: {
    label: 'How we work',
    titleBefore: 'From a town’s need to',
    titleAccent: 'running',
    titleAfter: 'water.',
    intro: 'How the Board’s projects move, as shown in its published work.',
    steps: [
      {
        title: 'Understanding the need',
        body: 'We host municipal leaders at our headquarters to discuss their needs for drilling, well repair and water-supply projects.',
        example: 'Meeting with Nesma municipality',
      },
      {
        title: 'Drilling or repair',
        body: 'Technical teams or the contracted company carry out the work under the Board’s supervision, from a new well to restarting a stopped one.',
        example: 'Al-Amoud well, Al-Mardoom',
      },
      {
        title: 'Equipping the well',
        body: 'We install submersible pumps to raise the well’s efficiency and keep supply steady.',
        example: '7 sites in Misrata',
      },
      {
        title: 'Field follow-up',
        body: 'Inspection tours of completed wells and wells under way, checking the work follows the approved technical plans.',
        example: 'Zawiya and Batin Al-Jabal',
      },
    ],
  },
  contact: {
    kicker: 'A question about a project or a well in your area?',
    big: 'Contact us',
    emailLabel: 'Email',
    email: 'Jehazomdw@gmail.com',
    phoneLabel: 'Phone',
    phone: '021-4811781',
    phoneHref: 'tel:+218214811781',
    addressLabel: 'Headquarters',
    address: 'Al-Dreibi, Tripoli, Libya',
    facebookLabel: 'Facebook',
    facebook: FB,
    pageCol: 'On this page',
    contactCol: 'Contact',
    followNote: 'We post project news as it happens on our Facebook page.',
    rights: 'All rights reserved.',
  },
}

export default en
