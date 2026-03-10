-- Add tactical_board_data JSONB to exercises table
ALTER TABLE "public"."exercises" 
ADD COLUMN "tactical_board_data" jsonb;
