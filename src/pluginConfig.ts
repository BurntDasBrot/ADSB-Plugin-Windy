import type { ExternalPluginConfig } from '@windy/interfaces';

const config: ExternalPluginConfig = {
    name: 'windy-plugin-adsb',
    version: '0.1.1',
    icon: '✈️',
    title: 'ADSB Plugin',
    description: 'ADSB Traffic.',
    author: 'Kiliandrian',
    repository: 'https://github.com/windycom/windy-plugin-template',
    desktopUI: 'embedded',
    mobileUI: 'small',
    routerPath: '/my-plugin',
    private: false,
};

export default config;
