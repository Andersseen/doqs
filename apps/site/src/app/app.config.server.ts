import { mergeApplicationConfig, ApplicationConfig, inject } from '@angular/core';
import { BEFORE_APP_SERIALIZED, provideServerRendering } from '@angular/platform-server';

import { appConfig } from './app.config';
import { SeoLinks } from './seo';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(),
    // Render hooks do not run on the server: copy the final title and description into the social tags before serializing.
    {
      provide: BEFORE_APP_SERIALIZED,
      multi: true,
      useFactory: () => {
        const seo = inject(SeoLinks);
        return () => seo.syncSocial();
      },
    },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
