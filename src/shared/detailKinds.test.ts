import { describe, it, expect } from 'vitest'
import { isOtherSection, readLabel } from './detailKinds'

const kind = (label: string) => readLabel(label).kind

describe('readLabel: names', () => {
  it('knows full-name boxes', () => {
    for (const l of ['Name', 'Full name', 'Your legal name', 'Print or Type Name', '(TYPE OR PRINT NAME)', 'Patient Name (First, Middle, Last)', '12a. – Name']) {
      expect(kind(l)).toBe('fullName')
    }
  })

  it('knows name parts', () => {
    expect(kind('First Name')).toBe('firstName')
    expect(kind('Given name')).toBe('firstName')
    expect(kind('Middle Name')).toBe('middleName')
    expect(kind('M.I.')).toBe('middleInitial')
    expect(kind('Last name')).toBe('lastName')
    expect(kind('Surname')).toBe('lastName')
    expect(kind('(a) First name and middle initial')).toBe('firstMiddleInitial')
  })

  it('knows a "last, first" name', () => {
    expect(kind('Name (Last, First, Middle)')).toBe('lastFirst')
    expect(kind('Last name, first name, MI')).toBe('lastFirstInitial')
    expect(kind('NAME (Print your name - Last, First, MI (Middle Initial))')).toBe('lastFirstInitial')
  })

  it('knows a name and address box, also for a party without a lawyer', () => {
    expect(kind('Name and address')).toBe('nameAddress')
    expect(kind('ATTORNEY OR PARTY WITHOUT ATTORNEY Name, State Bar number, and address')).toBe('nameAddress')
  })

  it('leaves other kinds of names alone', () => {
    for (const l of ['Maiden Name', 'Business name', 'Employer Name', 'Name of person served', 'Branch name', 'FIRM NAME', 'Name of entity', '(specify name)', 'ATTORNEY FOR (name)']) {
      expect(kind(l)).toBeNull()
    }
  })
})

describe('readLabel: address, phone, email', () => {
  it('knows address parts', () => {
    expect(kind('Address')).toBe('address')
    expect(kind('Home address')).toBe('address')
    expect(kind('STREET ADDRESS')).toBe('street')
    expect(kind('5 Address (number, street, and apt. or suite no.).')).toBe('street')
    expect(kind('Permanent Address (Street, City, State, ZIP Code, Country)')).toBe('fullAddress')
    expect(kind('Apt. No.')).toBe('apt')
    expect(kind('City')).toBe('city')
    expect(kind('City or town, state, and ZIP code')).toBe('cityStateZip')
    expect(kind('CITY AND ZIP CODE')).toBe('cityZip')
    expect(kind('State and zip code')).toBe('stateZip')
    expect(kind('Address (City, state, Zip Code)')).toBe('cityStateZip')
    expect(kind('State')).toBe('state')
    expect(kind('Zip')).toBe('zip')
    expect(kind('Postal code')).toBe('zip')
  })

  it('knows phones and email', () => {
    for (const l of ['Phone', 'TELEPHONE NO.', 'Telephone number', 'Mobile Phone', 'Cell', 'Phone [Day]', 'Daytime phone']) {
      expect(kind(l)).toBe('phone')
    }
    expect(kind('Home Phone')).toBe('homePhone')
    expect(kind('Area code')).toBe('areaCode')
    for (const l of ['Email', 'E-MAIL ADDRESS', 'E-mail address if available']) expect(kind(l)).toBe('email')
  })

  it('leaves phones and addresses that are not hers alone', () => {
    for (const l of ['Phone [Evening]', 'Phone (work)', 'Work Phone','Local Phone', 'Fax number', '[Evening]', 'Employer\'s address', 'Claim Address (Street, City, State, ZIP Code)', 'Dates You Will Be at This Address (mm-dd-yyyy)', 'g. Telephone, cell phone, and e-mail', 'Address (line 2)', 'Address [2]']) {
      expect(kind(l)).toBeNull()
    }
  })
})

describe('readLabel: dates and numbers', () => {
  it('knows birthdays, age, SSN, license and today', () => {
    expect(kind('Date of birth')).toBe('birthday')
    expect(kind('Birth Date (mm-dd-yyyy)')).toBe('birthday')
    expect(kind('DOB')).toBe('birthday')
    expect(kind('My age is (specify)')).toBe('age')
    expect(kind('Age')).toBe('age')
    expect(kind('(b) Social security number')).toBe('ssn')
    expect(kind('SSN')).toBe('ssn')
    expect(kind("Driver's license number")).toBe('license')
    expect(kind("Driver's license state")).toBe('licenseState')
    for (const l of ['Date', 'date', "Today's date", 'Date signed', 'Signature date']) expect(kind(l)).toBe('today')
  })

  it('leaves other dates alone', () => {
    for (const l of ['Date (m/d/yyyy)', '3. Date',"Employee's Signature: Date: / / __ .",'Effective Date','Date received', 'Date job started', 'Please take notice that, as of date', 'Date From']) {
      expect(kind(l)).toBeNull()
    }
  })

  it('reads the date order hint', () => {
    expect(readLabel('Birth Date (mm-dd-yyyy)').hint).toContain('mm-dd-yyyy')
  })

  it('reads split parts', () => {
    const r = readLabel('Social security number (part 2)')
    expect(r).toMatchObject({ kind: 'ssn', part: 2, base: readLabel('Social security number').base })
  })
})

describe('readLabel: long tooltips', () => {
  it('reads the sentence that asks for a detail', () => {
    expect(kind('Information About You. Enter Given Name (First Name)')).toBe('firstName')
    expect(kind('Section 1., Enter Middle Initial, if any')).toBe('middleInitial')
    expect(kind('Section 1., Enter Address (Street Number and Name).')).toBe('street')
    expect(kind('Section 1., Select State from the drop down list.')).toBe('state')
    expect(kind('Section 1: Enter U.S. Social Security Number.')).toBe('ssn')
    expect(kind('Information About You. Enter your Date of Birth. Enter the 2 digit month, 2 digit day and 4 digit year.')).toBe('birthday')
    expect(kind("Section 1., Enter Today's Date of Signature as 2-digit Month, 2-digit Day, and 4-digit Year.")).toBe('today')
    expect(kind('Information About Your Address. Present Physical Address (No P O Boxes). Enter the zip code.')).toBe('zip')
    expect(kind('Present Physical Address. Enter the Street Number and Name.')).toBe('street')
  })

  it('leaves a label that is only a [bracketed] note alone: the real question is beside it', () => {
    expect(kind('[Middle Name]')).toBeNull()
    expect(kind('…[Name (First, Middle, Last), Address, City, State, Zip]')).toBeNull()
    expect(kind('Phone [Day]')).toBe('phone')
  })

  it('leaves a box for several people alone', () => {
    expect(kind('Name(s)')).toBeNull()
    expect(kind('Address(es)')).toBeNull()
  })

  it('takes today only from a sentence about signing or today', () => {
    expect(kind('Date of Rehire, if applicable. Enter Date as 2 digit month, 2 digit day and 4 digit year.')).toBeNull()
    expect(kind('Your Signature. Date of Signature. Enter the 2 digit month, 2 digit day and 4 digit year.')).toBe('today')
  })

  it('marks boxes that say they are hers', () => {
    expect(readLabel('Your name (first name, initial, and last name)').self).toBe(true)
    expect(readLabel('Name').self).toBe(false)
    expect(readLabel('Print or Type Name').self).toBe(true)
    expect(readLabel('ATTORNEY OR PARTY WITHOUT ATTORNEY Name, State Bar number, and address').self).toBe(true)
  })

  it('reads address lines that list their parts', () => {
    expect(kind('New address (no., street, apt. no., city or town, state, and ZIP code).')).toBe('fullAddress')
    expect(kind('Current name, address (including apt., room, suite, or inmate no.), city, state, and ZIP code')).toBe('nameAddress')
    expect(kind('Your name (first name, initial, and last name)')).toBe('fullNameInitial')
  })

  it('leaves old addresses and a dead person alone', () => {
    expect(readLabel('Your old address (no., street, apt. no., city or town, state, and ZIP code).').other).toBe(true)
    expect(readLabel('▶ Decedent’s name').other).toBe(true)
    expect(kind('Information About Your Address. Previous Physical Address. Enter the zip code.')).toBeNull()
  })
})

describe('readLabel: held-out forms', () => {
  it('does not split a sentence inside brackets ("Apt. No." is not its own question)', () => {
    expect(kind('NEW ADDRESS – WHERE YOU LIVE (Required - DO NOT GIVE P.O. (Post Office) BOX. Include Street No. (Number) and Name, and Apt. No. (Apartment Number))')).not.toBe('apt')
  })

  it('leaves a label that runs on into a blank ("State of ___") alone', () => {
    for (const l of ['State of', 'County of', 'appeared before me on this', 'Name of']) expect(kind(l)).toBeNull()
  })

  it('leaves "if different" boxes to her', () => {
    expect(readLabel('Legal name (if different)').other).toBe(true)
    expect(readLabel('NEW ADDRESS - WHERE YOU GET YOUR MAIL (Required if different from your address for mail)').other).toBe(true)
    expect(isOtherSection('Mailing address, if different from above')).toBe(true)
  })

  it('treats a form for a student or a "fill only if" part as not surely hers', () => {
    expect(readLabel('Student First Name').other).toBe(true)
    expect(isOtherSection('Student Registration')).toBe(true)
    expect(isOtherSection('COMPLETE THIS FORM ONLY IF YOU ARE CLAIMING VETERANS’ PREFERENCE')).toBe(true)
  })
})

describe('readLabel: whose box', () => {
  it('marks boxes about someone else', () => {
    for (const l of ['Employer', "Employer's phone number", 'SUPERIOR COURT OF CALIFORNIA, COUNTY OF', "Landlord Name", "Requester's name and address (optional)", 'Spouse name', 'ATTORNEY FOR (name)']) {
      expect(readLabel(l).other).toBe(true)
    }
    expect(readLabel('ATTORNEY OR PARTY WITHOUT ATTORNEY Name, State Bar number, and address').other).toBe(false)
    expect(readLabel('Name').other).toBe(false)
  })

  it('marks party name boxes', () => {
    for (const l of ['PETITIONER', 'PLAINTIFF or PETITIONER', 'Respondent/Joint Petitioner B', 'DEFENDANT or RESPONDENT']) {
      expect(readLabel(l).party).toBe(true)
    }
    expect(readLabel('Name').party).toBe(false)
  })

  it('knows sections for someone else', () => {
    for (const s of ['Employers Only', 'For Office Use Only', 'For court use only', 'Spouse, Emergency Contact, Next of Kin', 'Primary Insurance Information', 'Employment Reference #1', "What is your current Landlord's Name?", 'Paid Preparer Use Only', '(To be completed by all adult household members only, if applicable)', 'Mailing Address (optional) Street Number']) {
      expect(isOtherSection(s)).toBe(true)
    }
    for (const s of [undefined, 'Step 1 Enter Personal Information', 'Patient Registration Information', 'NOTICE OF CHANGE OF ADDRESS OR OTHER']) {
      expect(isOtherSection(s)).toBe(false)
    }
  })
})
