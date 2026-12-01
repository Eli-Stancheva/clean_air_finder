import { Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { DailyAirQualityEntity } from '../../common/database/entities/DailyAirQualityEntity';

@Injectable()
export class AirQualityService { }
