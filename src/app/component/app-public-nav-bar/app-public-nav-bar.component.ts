import { Component, OnInit } from '@angular/core'
import { ConfigurationsService, NsPage } from '@sunbird-cb/utils-v2'

@Component({
    selector: 'ws-app-public-nav-bar',
    templateUrl: './app-public-nav-bar.component.html',
    styleUrls: ['./app-public-nav-bar.component.scss'],
    standalone: false
})
export class AppPublicNavBarComponent implements OnInit {
  appIcon: string | null = null
  logo = ''
  appName = ''
  navBar: Partial<NsPage.INavBackground> | null = null
  constructor(private readonly configSvc: ConfigurationsService) { }

  public get showPublicNavbar(): boolean {
    return true
  }

  ngOnInit() {
    if (this.configSvc.instanceConfig) {
      this.appIcon = this.configSvc.instanceConfig.logos.appTransparent
      this.appName = this.configSvc.instanceConfig.details.appName
      this.navBar = this.configSvc.primaryNavBar
    }
  }
}
