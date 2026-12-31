import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { BehaviorSubject, Observable, of } from 'rxjs'
import { finalize, shareReplay, tap } from 'rxjs/operators'
import * as _ from 'lodash'
import { environment } from '../../../../../../../../../../src/environments/environment'
import { isProviderMenuItemHidden } from '../models/menu.model'
const API_END_POINTS = {
  CREATE_CONTENTPARTNER: `/apis/proxies/v8/contentpartner/v2/create`,
  UPDATE_CONTENTPARTNER: `/apis/proxies/v8/contentpartner/v2/update`,
  UPLOAD_THUMBNAIL: `apis/proxies/v8/storage/v1/uploadCiosIcon`,
  UPLOAD_CIOS_CONTRACT: `/apis/proxies/v8/storage/v1/uploadCiosContract`,
  GET_PROVIDERS_LIST: `/apis/proxies/v8/contentpartner/v1/search`,
  DELETE_PROVIDER: `/apis/proxies/v8/contentpartner/v1/delete/`,
  ACTIVATE_PROVIDER: `/apis/proxies/v8/contentpartner/v1/activate`,
  GET_PROVIDER_DETAILS: (id: string) => `/apis/proxies/v8/contentpartner/v1/read/${id}`,
  UPLOAD_CONTENT: `/apis/proxies/v8/ciosIntegration/v1/loadContentFromExcel/`,
  UPLOAD_PROGRES: `/apis/proxies/v8/ciosIntegration/v1/loadContentProgressFromExcel/`,
  GET_FILES_LIST: `/apis/proxies/v8/ciosIntegration/v1/file/info/`,
  // GET_CONTENT_LIST: `/apis/proxies/v8/ciosIntegration/v1/readAllContentFromDb`,
  GET_CONTENT_LIST: `apis/proxies/v8/ciosIntegration/v1/search/content`,
  DELETE_NOT_PULISHED_COURSES: 'apis/proxies/v8/ciosIntegration/v1/deleteContent',
  DOWNLOAD_LOG: (gcpfileName: string) => `/apis/proxies/v8/storage/v1/downloadCiosLogs/${gcpfileName}`,
  CREATE_CONFIGURATION: `apis/proxies/v8/serviceregistry/config/create`,
  UPDATE_CONFIGURATION: `apis/proxies/v8/serviceregistry/config/update`,
  GET_CONFIGURATION: (configurationId: string) => `apis/proxies/v8/serviceregistry/config/read/${configurationId}`,

  GET_GROUPS_LIST: `/apis/proxies/v8/user/v1/groups`,
  READ_PROVIDER_ACCESS_SETTINGS: (partnerId: string) => `/apis/proxies/v8/accessSettings/provider/v1/read/${partnerId}`,
  UPSERT_PROVIDER_ACCESS_SETTINGS: '/apis/proxies/v8/accessSettings/provider/v1/upsert',
  READ_NOTIFICATION_SETTINGS: (partnerId: string) => `/apis/proxies/v8/accessSettings/provider/v1/notification/read/${partnerId}`,
  UPSERT_NOTIFICATION_SETTINGS: '/apis/proxies/v8/accessSettings/provider/v1/notification/upsert',

  GET_SSO_CONFIGURATION: (partnerId: string) => `/apis/proxies/v8/sso/read/${partnerId}`,
  CREATE_SSO_CONFIGURATION: (partnerId: string) => `/apis/proxies/v8/sso/create/${partnerId}`,
  UPDATE_SSO_CONFIGURATION: (partnerId: string) => `/apis/proxies/v8/sso/update/${partnerId}`,
  TEST_SSO_CONFIGURATION: `/apis/proxies/v8/sso/validateSaml`,
  LTI_SSO_TEST: (partnerCode: string) => `/apis/proxies/v8/ciosIntegration/lti/ssotest/${partnerCode}`,


  contentRegisterSearch: `/apis/proxies/v8/contentpartner/register/v1/search`,
  updateStatusRegisterProvider: `/apis/proxies/v8/contentpartner/register/v1/update`,
  REGISTERED_PROVIDER_READ: (id: string) => `/apis/proxies/v8/contentpartner/register/v1/readbyid?id=${id}`,
  FORM_READ: '/apis/v1/form/read',
}

const API_ERROR_FALLBACK = 'Something went wrong, please try again later'

export function apiErrorMessage(error: any): string {
  const message = [
    _.get(error, 'error.params.errMsg'),
    _.get(error, 'error.params.errmsg'),
    _.get(error, 'error.message'),
  ].find(text => typeof text === 'string' && text.trim())
  return message ? message.trim() : API_ERROR_FALLBACK
}

export type SavedIntegrationProtocol = '' | 'sso' | 'LTI'

@Injectable({
  providedIn: 'root',
})
export class MarketplaceService {
  currentMenuItem: BehaviorSubject<any> = new BehaviorSubject<number>(0);
  newProviderAdded: BehaviorSubject<any> = new BehaviorSubject<any>(null);
  // true once the provider settings (licence type and over all limit) are saved, which unlocks Access Settings
  providerSettingsSaved: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false)
  // Protocol saved on the Integration tab of the current provider: 'LTI', 'sso', or '' while nothing is saved.
  // Once saved the protocol is locked, so it only moves from '' to a value (it is reset when the provider page closes).
  savedIntegrationProtocol: BehaviorSubject<SavedIntegrationProtocol> = new BehaviorSubject<SavedIntegrationProtocol>('')

  // The saved protocol itself ('LTI' | 'sso'), or '' while nothing is saved
  get savedIntegrationProtocolValue(): SavedIntegrationProtocol {
    return this.savedIntegrationProtocol.value
  }

  // Last successful SSO read response, kept so the parent page and the Integration tab share one API call
  private ssoConfigurationResponse: { partnerId: string, response: any } | null = null
  // SSO read call still in progress, so a second caller waits for it instead of calling the API again
  private ssoConfigurationInProgress: { partnerId: string, request: Observable<any> } | null = null
  // Only the latest SSO read may store its response, so an older call finishing late can't overwrite fresher data
  private ssoConfigurationRequestId = 0

  setSavedIntegrationProtocol(protocol: SavedIntegrationProtocol) {
    if (this.savedIntegrationProtocol.value !== protocol) {
      this.savedIntegrationProtocol.next(protocol)
    }
  }

  // True for a configure-provider menu item hidden for the saved protocol (Course Onboarding for LTI)
  isMenuItemHiddenForSavedProtocol(slug: string): boolean {
    return isProviderMenuItemHidden({ slug }, this.savedIntegrationProtocol.value)
  }

  // Deep linking URL saved in the provider's LTI configuration, or '' when there is none (always '' for SSO).
  // Unlike the protocol it stays editable after saving, so it can change either way.
  savedDeepLinkingUrl: BehaviorSubject<string> = new BehaviorSubject<string>('')

  get savedDeepLinkingUrlValue(): string {
    return this.savedDeepLinkingUrl.value
  }

  setSavedDeepLinkingUrl(deepLinkingUrl: string | null | undefined) {
    const value = `${deepLinkingUrl || ''}`.trim()
    if (this.savedDeepLinkingUrl.value !== value) {
      this.savedDeepLinkingUrl.next(value)
    }
  }

  constructor(
    private http: HttpClient,
  ) { }

  createProvider(formBody: any) {
    return this.http.post(`${API_END_POINTS.CREATE_CONTENTPARTNER}`, formBody)
  }

  updateProvider(formBody: any) {
    return this.http.post(`${API_END_POINTS.UPDATE_CONTENTPARTNER}`, formBody)
  }

  uploadThumbNail(
    icon: any
  ): Observable<any> {
    const file = icon.get('content') as File
    const fileName = file.name
    const newFormData = new FormData()
    newFormData.append('file', file, fileName)
    const url = `${API_END_POINTS.UPLOAD_THUMBNAIL}`
    return this.http.post<any>(
      url,
      newFormData
    )
  }

  uploadCIOSContract(
    data: any
  ): Observable<any> {
    const file = data.get('content') as File
    const fileName = file.name
    const newFormData = new FormData()
    newFormData.append('file', file, fileName)
    const url = `${API_END_POINTS.UPLOAD_CIOS_CONTRACT}`
    return this.http.post<any>(
      url,
      newFormData
    )
  }

  getProvidersList(formBody: any) {
    return this.http.post(`${API_END_POINTS.GET_PROVIDERS_LIST}`, formBody)
  }

  deleteProvider(providerId: string) {
    return this.http.delete(`${API_END_POINTS.DELETE_PROVIDER}${providerId}`)
  }

  activateProvider(formBody: any) {
    return this.http.put(`${API_END_POINTS.ACTIVATE_PROVIDER}`, formBody)
  }

  getProviderDetails(id: string) {
    return this.http.get(API_END_POINTS.GET_PROVIDER_DETAILS(id))
  }

  // The user groups of Access Settings, with what each has consumed, and the provider's licence totals (result.licence)
  readProviderAccessSettings(partnerId: string): Observable<any> {
    return this.http.get(API_END_POINTS.READ_PROVIDER_ACCESS_SETTINGS(partnerId))
  }

  // Writes only the user groups. A group with its userGroupId is updated, one without is created, and a saved group
  // left out is deleted.
  upsertProviderAccessSettings(formBody: any): Observable<any> {
    return this.http.put(API_END_POINTS.UPSERT_PROVIDER_ACCESS_SETTINGS, formBody)
  }

  // The thresholds (read-only), which of them have sent their alert, and the recipients of Licence Notifications
  readNotificationSettings(partnerId: string): Observable<any> {
    return this.http.get(API_END_POINTS.READ_NOTIFICATION_SETTINGS(partnerId))
  }

  upsertNotificationSettings(formBody: any): Observable<any> {
    return this.http.put(API_END_POINTS.UPSERT_NOTIFICATION_SETTINGS, formBody)
  }

  // saved with the rest of the provider's details through the existing provider update
  updateProviderPreference(providerDetails: any, providerPreference: boolean): Observable<any> {
    const formBody = _.cloneDeep(providerDetails)
    formBody.data = { ...formBody.data, providerPreference }
    return this.updateProvider(formBody)
  }

  getGroupsList() {
    return this.http.get(`${API_END_POINTS.GET_GROUPS_LIST}`)
  }

  getContentList(providerId: any) {
    return this.http.get(`${API_END_POINTS.GET_FILES_LIST}${providerId}`)
  }

  uploadContent(
    data: any,
    partnerCode: string,
    partnerId: string
  ): Observable<any> {
    const file = data.get('content') as File
    const fileName = file.name
    const newFormData = new FormData()
    newFormData.append('file', file, fileName)
    const url = `${API_END_POINTS.UPLOAD_CONTENT}${partnerCode}/${partnerId}`
    return this.http.post<any>(
      url,
      newFormData
    )
  }

  uploadProgress(
    data: any,
    partnerCode: string
  ): Observable<any> {
    const file = data.get('content') as File
    const newFormData = new FormData()
    newFormData.append('file', file)
    const url = `${API_END_POINTS.UPLOAD_PROGRES}${partnerCode}`
    return this.http.post<any>(
      url,
      newFormData
    )
  }

  convertResourceUrl(url?: string): string {
    if (!url) return ''
    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      return url
    }

    const firstSlash = parsed.pathname.indexOf('/', 1)
    if (firstSlash === -1) return url

    const resourcePath = parsed.pathname.slice(firstSlash)
    return `${environment.contentHost}/content-store${resourcePath}`
  }

  getCoursesList(formBody: any) {
    return this.http.post<any>(`${API_END_POINTS.GET_CONTENT_LIST}`, formBody)
  }

  // deleteCourse(courseId: string) {
  //   return this.http.delete(`${API_END_POINTS.DELETE_COURSE}${courseId}`)
  // }

  deleteUnPublishedCourses(formBody: any) {
    return this.http.post<any>(`${API_END_POINTS.DELETE_NOT_PULISHED_COURSES}`, formBody, { responseType: 'text' as 'json' })
  }

  downloadLogs(gcpfileName: string) {
    return this.http.get<any>(API_END_POINTS.DOWNLOAD_LOG(gcpfileName), { responseType: 'blob' as 'json' })
  }

  //#region (via api)
  createConfiguration(formBody: any) {
    return this.http.post(`${API_END_POINTS.CREATE_CONFIGURATION}`, formBody)
  }

  updateConfiguration(formBody: any) {
    return this.http.post(`${API_END_POINTS.UPDATE_CONFIGURATION}`, formBody)
  }

  getConfiguraionDetails(configurationId: string) {
    return this.http.get(`${API_END_POINTS.GET_CONFIGURATION(configurationId)}`)
  }
  //#endregion

  // Always calls the SSO read API (use it after a save/change to get the latest data) and stores the response
  getSSOConfiguration(partnerId: string): Observable<any> {
    this.ssoConfigurationRequestId = 1 + this.ssoConfigurationRequestId
    const requestId = this.ssoConfigurationRequestId
    const request = this.http.get(`${API_END_POINTS.GET_SSO_CONFIGURATION(partnerId)}`).pipe(
      tap((response: any) => {
        if (requestId === this.ssoConfigurationRequestId && _.get(response, 'params.status') === 'success') {
          this.ssoConfigurationResponse = { partnerId, response }
        }
      }),
      finalize(() => {
        if (requestId === this.ssoConfigurationRequestId) {
          this.ssoConfigurationInProgress = null
        }
      }),
      // every subscriber of an in-progress call shares its single HTTP request and gets its response
      shareReplay(1),
    )
    this.ssoConfigurationInProgress = { partnerId, request }
    return request
  }

  // Returns the stored SSO read response; waits for the call in progress; calls the API only when neither exists
  getSavedSSOConfiguration(partnerId: string): Observable<any> {
    if (this.ssoConfigurationResponse && this.ssoConfigurationResponse.partnerId === partnerId) {
      return of(this.ssoConfigurationResponse.response)
    }
    if (this.ssoConfigurationInProgress && this.ssoConfigurationInProgress.partnerId === partnerId) {
      return this.ssoConfigurationInProgress.request
    }
    return this.getSSOConfiguration(partnerId)
  }

  // Forgets the stored SSO response, e.g. when the provider page is left
  clearSavedSSOConfiguration() {
    this.ssoConfigurationRequestId = 1 + this.ssoConfigurationRequestId
    this.ssoConfigurationResponse = null
    this.ssoConfigurationInProgress = null
  }

  createSSOConfiguration(partnerId: string, formBody: any) {
    return this.http.post(`${API_END_POINTS.CREATE_SSO_CONFIGURATION(partnerId)}`, formBody)
  }

  updateSSOConfiguration(partnerId: string, formBody: any) {
    return this.http.post(`${API_END_POINTS.UPDATE_SSO_CONFIGURATION(partnerId)}`, formBody)
  }

  testSSOConfiguration(formBody: any) {
    return this.http.post(`${API_END_POINTS.TEST_SSO_CONFIGURATION}`, formBody)
  }

  ltiSSOTest(partnerCode: string) {
    return this.http.get(`${API_END_POINTS.LTI_SSO_TEST(partnerCode)}`)
  }

  contentRegisterList(formBody: any) {
    return this.http.post(`${API_END_POINTS.contentRegisterSearch}`, formBody)
  }

  changeStatusRegisterProvider(formBody: any) {
    return this.http.post(`${API_END_POINTS.updateStatusRegisterProvider}`, formBody)
  }

  downloadAssetFile(assetPath: string, fileName?: string): void {
    const link = document.createElement('a')
    link.href = assetPath
    link.download = fileName || assetPath.split('/').pop() || 'file'
    link.target = '_blank'

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  readRegisteredProviderDetails(id: string) {
    return this.http.get(`${API_END_POINTS.REGISTERED_PROVIDER_READ(id)}`)
  }

  readMarketPlaceConfiguration() {
    const request = {
      request: {
        type: 'page',
        subType: 'market-place-configuration',
        action: 'page-configuration',
        component: 'spv',
        rootOrgId: '*',
      },
    }
    return this.http.post<any>(`${API_END_POINTS.FORM_READ}`, request)
  }

}
