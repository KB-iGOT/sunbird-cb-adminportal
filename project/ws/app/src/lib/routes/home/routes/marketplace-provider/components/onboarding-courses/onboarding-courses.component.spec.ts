import { ComponentFixture, TestBed } from '@angular/core/testing'
import { NO_ERRORS_SCHEMA } from '@angular/core'
import { DatePipe } from '@angular/common'
import { MatSnackBar } from '@angular/material/snack-bar'
import { BehaviorSubject, of } from 'rxjs'

import { OnboardingCoursesComponent } from './onboarding-courses.component'
import { MarketplaceService } from '../../services/marketplace.service'

describe('OnboardingCoursesComponent', () => {
  let component: OnboardingCoursesComponent
  let fixture: ComponentFixture<OnboardingCoursesComponent>
  let marketPlaceSvc: any

  beforeEach(() => {
    marketPlaceSvc = {
      deleteUnPublishedCourses: jest.fn().mockReturnValue(of({})),
      downloadLogs: jest.fn().mockReturnValue(of({})),
      getContentList: jest.fn().mockReturnValue(of({ result: { data: [], totalCount: 0 } })),
      getCoursesList: jest.fn().mockReturnValue(of({ result: { content: [], count: 0 } })),
      savedIntegrationProtocol: new BehaviorSubject<string>(''),
      savedDeepLinkingUrl: new BehaviorSubject<string>(''),
    }
    TestBed.configureTestingModule({
      declarations: [OnboardingCoursesComponent],
      providers: [
        DatePipe,
        { provide: MarketplaceService, useValue: marketPlaceSvc },
        { provide: MatSnackBar, useValue: { open: jest.fn(), openFromComponent: jest.fn() } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
    fixture = TestBed.createComponent(OnboardingCoursesComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should not fetch table data when providerDetails is not set', () => {
    expect(marketPlaceSvc.getContentList).not.toHaveBeenCalled()
  })

  it('should disable pagination for upload status', () => {
    expect(component.contentTableData.showPagination).toBe(false)
  })

  describe('Add Course', () => {
    it('should stay disabled until an integration protocol is saved', () => {
      expect(component.isIntegrationSaved).toBe(false)
      component.addCourses()
      expect(component.addCoursesFlag).toBe(false)
    })

    it('should enable as soon as an SSO integration is saved', () => {
      marketPlaceSvc.savedIntegrationProtocol.next('sso')
      expect(component.savedIntegrationProtocol).toBe('sso')
      expect(component.isIntegrationSaved).toBe(true)
      component.addCourses()
      expect(component.addCoursesFlag).toBe(true)
    })

    it('should show why it is disabled until the integration is saved', () => {
      expect(component.isAddCourseDisabled).toBe(true)
      expect(component.addCourseDisabledTooltip).toBe('Save the Integration settings to add a course')
    })

    it('should have no tooltip once it is enabled', () => {
      marketPlaceSvc.savedIntegrationProtocol.next('sso')
      expect(component.isAddCourseDisabled).toBe(false)
      expect(component.addCourseDisabledTooltip).toBe('')
    })

    it('should be disabled, pointing to the Creation Portal, when a deep linking URL is saved', () => {
      marketPlaceSvc.savedIntegrationProtocol.next('LTI')
      marketPlaceSvc.savedDeepLinkingUrl.next('https://tool.example.com/deep-link')
      expect(component.savedDeepLinkingUrl).toBe('https://tool.example.com/deep-link')
      expect(component.isAddCourseDisabled).toBe(true)
      expect(component.addCourseDisabledTooltip).toBe('You can add courses using the deep link in the Creation Portal')
      component.addCourses()
      expect(component.addCoursesFlag).toBe(false)
    })

    it('should be disabled for an LTI provider without a deep linking URL', () => {
      marketPlaceSvc.savedIntegrationProtocol.next('LTI')
      expect(component.isAddCourseDisabled).toBe(true)
      expect(component.addCourseDisabledTooltip).toBe('Courses cannot be added here for an LTI provider')
      component.addCourses()
      expect(component.addCoursesFlag).toBe(false)
    })

    it('should stay disabled for LTI when the deep linking URL is removed, switching to the LTI message', () => {
      marketPlaceSvc.savedIntegrationProtocol.next('LTI')
      marketPlaceSvc.savedDeepLinkingUrl.next('https://tool.example.com/deep-link')
      marketPlaceSvc.savedDeepLinkingUrl.next('')
      expect(component.isAddCourseDisabled).toBe(true)
      expect(component.addCourseDisabledTooltip).toBe('Courses cannot be added here for an LTI provider')
    })

    it('should show the save message first when nothing is saved, even with a deep linking URL', () => {
      marketPlaceSvc.savedDeepLinkingUrl.next('https://tool.example.com/deep-link')
      expect(component.isAddCourseDisabled).toBe(true)
      expect(component.addCourseDisabledTooltip).toBe('Save the Integration settings to add a course')
    })

    it('should stop listening when destroyed', () => {
      component.ngOnDestroy()
      marketPlaceSvc.savedIntegrationProtocol.next('LTI')
      marketPlaceSvc.savedDeepLinkingUrl.next('https://tool.example.com/deep-link')
      expect(component.isIntegrationSaved).toBe(false)
      expect(component.hasDeepLinkingUrl).toBe(false)
    })
  })
})
