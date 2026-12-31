import { ComponentFixture, TestBed } from '@angular/core/testing'
import { NO_ERRORS_SCHEMA } from '@angular/core'
import { FormBuilder, ReactiveFormsModule } from '@angular/forms'
import { MatDialog } from '@angular/material/dialog'
import { MatSnackBar } from '@angular/material/snack-bar'
import { ActivatedRoute } from '@angular/router'
import { of } from 'rxjs'

import { BulkUploadCoursesComponent } from './bulk-upload-courses.component'
import { MarketplaceService } from '../../services/marketplace.service'

describe('BulkUploadCoursesComponent', () => {
  let component: BulkUploadCoursesComponent
  let fixture: ComponentFixture<BulkUploadCoursesComponent>
  let marketPlaceSvc: any
  const pageData = { data: { trasformContentJson: [{ spec: {}, requiredList: [] }] } }

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [BulkUploadCoursesComponent],
      imports: [ReactiveFormsModule],
      providers: [
        FormBuilder,
        {
          provide: MarketplaceService,
          useFactory: () => {
            marketPlaceSvc = {
              downloadAssetFile: jest.fn().mockReturnValue(of({})),
              updateProvider: jest.fn().mockReturnValue(of({})),
              uploadContent: jest.fn().mockReturnValue(of({})),
              savedIntegrationProtocolValue: '',
            }
            return marketPlaceSvc
          },
        },
        { provide: MatSnackBar, useValue: { open: jest.fn(), openFromComponent: jest.fn() } },
        { provide: MatDialog, useValue: { open: jest.fn().mockReturnValue({ afterClosed: () => of(false), close: jest.fn() }) } },
        { provide: ActivatedRoute, useValue: { data: of({ pageData }), snapshot: { data: { pageData } } } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
    fixture = TestBed.createComponent(BulkUploadCoursesComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should read configuration data from route', () => {
    expect(component.providerConfiguration).toEqual(pageData.data)
    expect(component.configurationData).toEqual(pageData.data)
  })

  describe('required transformation controls', () => {
    const buildControls = (protocol: string) => {
      marketPlaceSvc.savedIntegrationProtocolValue = protocol
      component.providerConfiguration = {
        trasformContentJson: [{
          spec: { 'Course Name': 'name', Duration: 'duration', Topic: 'topic' },
          requiredList: ['Course Name', 'Duration'],
          ltiList: {
            ltiSpec: { 'Launch Url': 'launchUrl' },
            ltiRequiredList: ['Launch Url', 'Duration'],
          },
        }],
      }
      component.transFormContentKeysAndControls = []
      component.initializTransforamtionControls()
      return component.transFormContentKeysAndControls
        .filter((control: any) => control.isRequired)
        .map(control => control.controlName)
    }

    it('should add only the common spec and requiredList when the saved protocol is SSO', () => {
      expect(buildControls('sso')).toEqual(['CourseName', 'Duration'])
      expect(Object.keys(component.transforamtionForm.controls)).toEqual(['CourseName', 'Duration', 'Topic'])
    })

    it('should also add ltiSpec and ltiRequiredList (without duplicates) when the saved protocol is LTI', () => {
      expect(buildControls('LTI')).toEqual(['CourseName', 'Duration', 'LaunchUrl'])
      expect(component.getTransformationRequiredList()).toEqual(['Course Name', 'Duration', 'Launch Url'])
      expect(component.transforamtionForm.get('LaunchUrl')!.hasError('required')).toBe(true)
      expect(component.transforamtionForm.get('Topic')!.hasError('required')).toBe(false)
    })

    it('should keep requiredList when an LTI provider has no ltiList configured', () => {
      marketPlaceSvc.savedIntegrationProtocolValue = 'LTI'
      component.providerConfiguration = { trasformContentJson: [{ spec: { 'Course Name': 'name' }, requiredList: ['Course Name'] }] }
      expect(component.getTransformationRequiredList()).toEqual(['Course Name'])
      expect(component.getTransformationSpec()).toEqual({ 'Course Name': 'name' })
    })

    it('should save the LTI mapping in spec and not send requiredList or ltiList', () => {
      buildControls('LTI')
      component.providerDetalsBeforUpdate = { id: '1' }
      component.transforamtionForm.setValue({ CourseName: 'h1', Duration: 'h2', Topic: 'h3', LaunchUrl: 'h4' })
      component.upDateTransforamtionDetails()
      expect(marketPlaceSvc.updateProvider).toHaveBeenCalledWith({
        id: '1',
        trasformContentJson: [{ spec: { h1: 'name', h2: 'duration', h3: 'topic', h4: 'launchUrl' } }],
      })
    })
  })

  it('should strip surrounding quotes and whitespace from csv headers', () => {
    expect(component.getHeaderArray(['"name","code",plain ,"in"side"'])).toEqual(['name', 'code', 'plain', 'in"side'])
  })
})
