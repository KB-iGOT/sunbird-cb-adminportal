import { AfterViewInit, Component, OnDestroy, OnInit } from '@angular/core'
import { MatSnackBar } from '@angular/material/snack-bar'
import { ActivatedRoute } from '@angular/router'
import { Subscription } from 'rxjs'
import { MarketplaceService } from '../../services/marketplace.service'
import { HttpErrorResponse } from '@angular/common/http'
import * as _ from 'lodash'
import { canAccessProviderMenuItem, MARKETPLACE_CONFIGURE_PROVIDERS_MENU, ProviderMenuItems } from '../../models/menu.model'
import { NavigationExternalService } from '../../../../../../../../../../../src/app/services/navigation-external.service'
import { SnackbarComponent } from '@sunbird-cb/consumption'
import { ConfigurationsService } from '@sunbird-cb/utils-v2'

@Component({
    selector: 'ws-app-configure-provider',
    templateUrl: './configure-provider.component.html',
    styleUrls: ['./configure-provider.component.scss'],
    standalone: false
})
export class ConfigureProviderComponent implements OnInit, OnDestroy, AfterViewInit {
  opened: boolean = true
  currentMenuDetails: any
  menuSubscription: Subscription = new Subscription()
  activeMenuItem: any

  routerParams: any
  selectedIndex = 0
  providerDetails: any
  disableCourseCatalog = true

  helpCenterGuide = {
    header: 'Content Upload Details: Video Guides and Tips',
    guideNotes: [
      `Upload the certificate using a SVG file.`,
    ],
    helpVideoLink: `/assets/public/content/guide-videos/CIOS_Updated_demo.mp4`,
  }

  instructionsList = [
    'Please ensure the Certificate file is named correctly'
  ]

  routeSubscription: Subscription = new Subscription()
  constructor(
    private activateRoute: ActivatedRoute,
    private snackBar: MatSnackBar,
    private marketPlaceSvc: MarketplaceService,
    private externalsvc: NavigationExternalService,
    private configSvc: ConfigurationsService,
  ) {
  }

  activeMenuItemEvent(event: any): void {
    this.currentMenuDetails = event.activeMenuItem
    this.activeMenuItem = event.activeMenuItem.slug
  }

  ngOnInit() {
    this.getRoutesData()
    // Course Onboarding is hidden for LTI: leave it when the protocol becomes known while it is open
    this.routeSubscription.add(
      this.marketPlaceSvc.savedIntegrationProtocol.subscribe(() => this.leaveHiddenMenuItem())
    )
    // ...or when a tab is opened (e.g. from a ?tab= link) that is hidden for the saved protocol
    this.routeSubscription.add(
      this.marketPlaceSvc.currentMenuItem.subscribe(() => this.leaveHiddenMenuItem())
    )
  }

  ngAfterViewInit(): void {
    this.activeMenuItem = MARKETPLACE_CONFIGURE_PROVIDERS_MENU[0].slug
    this.marketPlaceSvc.currentMenuItem.next(MARKETPLACE_CONFIGURE_PROVIDERS_MENU[0])

    this.routeSubscription.add(
      this.activateRoute.queryParams.subscribe(params => {
        this.routerParams = params
        if (params['tab']) {
          const menuItem = MARKETPLACE_CONFIGURE_PROVIDERS_MENU.find(item => item.slug === params['tab']
            && canAccessProviderMenuItem(item, this.configSvc.userRoles))
          if (menuItem) {
            this.activeMenuItem = menuItem.slug
            this.marketPlaceSvc.currentMenuItem.next(menuItem)
          }
        }
      })
    )
  }

  // Moves to the first menu item (Provider Details) when the open tab is hidden for the saved protocol
  private leaveHiddenMenuItem(): void {
    if (this.activeMenuItem && this.marketPlaceSvc.isMenuItemHiddenForSavedProtocol(this.activeMenuItem)) {
      this.activeMenuItem = MARKETPLACE_CONFIGURE_PROVIDERS_MENU[0].slug
      this.marketPlaceSvc.currentMenuItem.next(MARKETPLACE_CONFIGURE_PROVIDERS_MENU[0])
    }
  }

  ngOnDestroy(): void {
    if (this.routeSubscription) {
      this.routeSubscription.unsubscribe()
      this.externalsvc.breadcrumnItems.next([])
    }
    this.marketPlaceSvc.providerSettingsSaved.next(false)
    this.marketPlaceSvc.setSavedIntegrationProtocol('')
    this.marketPlaceSvc.setSavedDeepLinkingUrl('')
    this.marketPlaceSvc.clearSavedSSOConfiguration()
    // the provider onboarded here mustn't enable the tabs of the next onboarding
    this.marketPlaceSvc.newProviderAdded.next(null)
  }

  openProviderSettings(): void {
    const providerSettingsMenu = MARKETPLACE_CONFIGURE_PROVIDERS_MENU.find(item => item.slug === ProviderMenuItems.ProviderSettings)
    if (providerSettingsMenu) {
      this.activeMenuItem = providerSettingsMenu.slug
      this.marketPlaceSvc.currentMenuItem.next(providerSettingsMenu)
    }
  }

  private updateProviderSettingsSavedState(): void {
    const isSaved = !!(_.get(this.providerDetails, 'data.licenseType') && _.get(this.providerDetails, 'data.overAllLimit'))
    this.marketPlaceSvc.providerSettingsSaved.next(isSaved)
  }

  // Works out which integration protocol is saved, so tabs other than Integration (e.g. Add Course) know it
  // without opening the Integration tab. LTI is saved on the provider itself; SSO lives behind the SSO read API.
  private updateSavedIntegrationProtocol(): void {
    const providerId = _.get(this.providerDetails, 'id')
    if (!providerId) {
      return
    }
    const isLtiProvider = `${_.get(this.providerDetails, 'data.protocol', '')}`.trim().toUpperCase() === 'LTI'
    // Refreshed on every provider load: the deep linking URL can still be edited after the LTI protocol is saved
    this.marketPlaceSvc.setSavedDeepLinkingUrl(isLtiProvider ? _.get(this.providerDetails, 'data.ltiConfiguration.deepLinkingUrl', '') : '')
    if (isLtiProvider) {
      this.marketPlaceSvc.setSavedIntegrationProtocol('LTI')
      return
    }
    // A saved protocol is locked, so a known value never needs to be read again
    if (this.marketPlaceSvc.savedIntegrationProtocolValue) {
      return
    }
    // Shared with the Integration tab: it reuses this response (or waits for this call) instead of calling again
    this.marketPlaceSvc.getSavedSSOConfiguration(providerId).subscribe({
      next: (response: any) => {
        if (_.get(response, 'params.status') === 'success' && !_.isEmpty(_.get(response, 'result.ssoData'))) {
          this.marketPlaceSvc.setSavedIntegrationProtocol('sso')
        }
      },
      // No SSO configuration yet: the value stays '' and Add Course stays disabled
      error: () => { },
    })
  }

  getRoutesData() {
    this.routeSubscription.add(
      this.activateRoute.data.subscribe(data => {
        if (data.providerDetails && data.providerDetails.error) {
          this.showSnackBar(data.providerDetails.error, 'error')
        }
        if (data.providerDetails && data.providerDetails.data) {
          this.disableCourseCatalog = false
          this.providerDetails = data.providerDetails.data.result
        }
        this.updateProviderSettingsSavedState()
        this.updateSavedIntegrationProtocol()
        if (_.get(data, 'pageData.data.configureCertificateGuide')) {
          this.helpCenterGuide = _.get(data, 'pageData.data.configureCertificateGuide.helpCenterGuide', this.helpCenterGuide)
          this.instructionsList = _.get(data, 'pageData.data.configureCertificateGuide.instructions', this.instructionsList)
        }

        this.externalsvc.breadcrumnItems.next(
          [
            {
              label: 'Content Marketplace',
              route: '/app/home/marketplace-providers',
              active: false
            },
            {
              label: this.providerDetails?.data?.contentPartnerName || 'New Provider',
              active: true
            }
          ]
        )
      })
    )
  }

  getProviderDetails(event: any) {
    if (this.providerDetails && this.providerDetails.id && event) {
      const providerId = this.providerDetails.id
      this.providerDetails = null
      this.marketPlaceSvc.getProviderDetails(providerId).subscribe({
        next: (responce: any) => {
          this.disableCourseCatalog = false
          this.providerDetails = responce.result
          this.updateProviderSettingsSavedState()
          this.updateSavedIntegrationProtocol()
        },
        error: (error: HttpErrorResponse) => {
          const errmsg = _.get(error, 'error.params.errMsg', 'Something went worng, please try again later')
          this.showSnackBar(errmsg, 'error')
        },
      })
    }
  }


  showSnackBar(message: string, type: 'error' | 'success') {
    this.snackBar.openFromComponent(SnackbarComponent, {
      data: {
        message: message, type: type,
      }, duration: 5000, panelClass: type,
    })
  }

}
