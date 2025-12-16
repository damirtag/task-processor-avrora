import { IsString, IsNumber, IsNotEmpty, Min, Max } from 'class-validator';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  payload: string;

  @IsNumber()
  @Min(1)
  @Max(10)
  priority: number;
}
