import type { ExternalPluginConfig } from '@windy/interfaces';

const config: ExternalPluginConfig = {
    name: 'windy-plugin-ADSB',
    version: '1.0.0',
    icon: '✈️',
    title: 'ADSB',
    description: 'ADSB Traffic.',
    author: 'KA',
    repository: 'https://github.com/windycom/windy-plugin-template',
    desktopUI: 'embedded',
    mobileUI: 'small',
    routerPath: '/my-plugin',
    private: false,
};

export default config;
