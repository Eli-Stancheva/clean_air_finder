import { UTCDate } from "@date-fns/utc"
import { eachDayOfInterval, subMonths, subDays, format, isMatch, differenceInCalendarDays } from 'date-fns'

export class DateUtils {
    static getLastThreeMonthsDates(): string[] {
        const today = new UTCDate()
        return eachDayOfInterval({ //generates all days between start and end
            start: subMonths(today, 3), //returns the data 3 months before now
            end: subDays(today, 1) //returns yesturday
        }).map(date => format(date, 'yyyy-MM-dd'))
    }

    static isValidDate(date: string): boolean {
        return typeof date === 'string'
            && /^\d{4}-\d{2}-\d{2}$/.test(date)
            && isMatch(date, 'yyyy-MM-dd')
    }

    static getDaysBetween(from: string, to: string) {
        return differenceInCalendarDays(new UTCDate(to), new UTCDate(from)) + 1 // +1 because we want to count all day between from and to
    }
}


