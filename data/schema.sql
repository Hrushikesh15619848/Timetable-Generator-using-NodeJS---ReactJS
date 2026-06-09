-- ChronosClass Database Schema
-- Run this file to initialise the school_timetable database

CREATE DATABASE IF NOT EXISTS school_timetable
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE school_timetable;

-- Periods (schedule blocks in a day)
CREATE TABLE IF NOT EXISTS periods (
  id          VARCHAR(32)   PRIMARY KEY,
  name        VARCHAR(100)  NOT NULL,
  start_time  VARCHAR(8)    NOT NULL,
  end_time    VARCHAR(8)    NOT NULL,
  is_break    TINYINT(1)    NOT NULL DEFAULT 0,
  sort_order  INT           NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Sections (e.g. A, B, C)
CREATE TABLE IF NOT EXISTS sections (
  id    VARCHAR(32)   PRIMARY KEY,
  name  VARCHAR(20)   NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Classes (e.g. Grade 9 - Section A)
CREATE TABLE IF NOT EXISTS classes (
  id         VARCHAR(32)  PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  section    VARCHAR(20)  NOT NULL,
  UNIQUE KEY uq_class_section (name, section)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Subjects master
CREATE TABLE IF NOT EXISTS subjects (
  id    VARCHAR(32)   PRIMARY KEY,
  name  VARCHAR(100)  NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Teachers
CREATE TABLE IF NOT EXISTS teachers (
  id    VARCHAR(32)   PRIMARY KEY,
  name  VARCHAR(150)  NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Allotments (teacher → class → subject → periods/week)
CREATE TABLE IF NOT EXISTS allotments (
  id               VARCHAR(32)  PRIMARY KEY,
  teacher_id       VARCHAR(32)  NOT NULL,
  class_id         VARCHAR(32)  NOT NULL,
  subject          VARCHAR(100) NOT NULL,
  periods_per_week INT          NOT NULL DEFAULT 1,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Generated timetable slots
CREATE TABLE IF NOT EXISTS timetable (
  id          VARCHAR(32)  PRIMARY KEY,
  class_id    VARCHAR(32)  NOT NULL,
  teacher_id  VARCHAR(32)  NOT NULL,
  subject     VARCHAR(100) NOT NULL,
  period_id   VARCHAR(32)  NOT NULL,
  day         INT          NOT NULL COMMENT '1=Mon … 6=Sat',
  FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
  FOREIGN KEY (period_id)  REFERENCES periods(id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
