import React from 'react';
import {
  Box,
  Chip,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Tooltip,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';

import { AdvisorRepository } from '../../../services/advisorRepository';
import { preloadSchoolCatalog, preloadSchoolDetail } from '../../../services/prefetchManager';
import { getFutureImTagStyles } from '../../../theme/advisorTheme';
import type { CuratedSchoolCourse, SemesterCode, SolvedCourse } from '../../../types/advisor';

export interface SchoolSemesterGroup {
  semester: SemesterCode;
  label: string;
  courses: SolvedCourse[];
}

export const SchoolSemesterTable: React.FC<{
  groups: SchoolSemesterGroup[];
  themeMode: 'light' | 'dark';
  customSchoolCourses?: Record<string, CuratedSchoolCourse>;
  onOpenCourse: (code: string, semester: SemesterCode) => void;
  onAddCourse: (semester: SemesterCode) => void;
  onRemoveCourse: (code: string) => void;
}> = React.memo(({
  groups,
  themeMode,
  customSchoolCourses,
  onOpenCourse,
  onAddCourse,
  onRemoveCourse,
}) => (
  <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden', width: '100%', minWidth: 0 }}>
    <Table
      size="small"
      aria-label="按学期排列的校内课程"
      sx={{
        width: '100%',
        tableLayout: 'fixed',
        '& .MuiTableCell-root': { borderColor: 'divider' },
        '& tr:last-of-type > *': { borderBottom: 0 },
      }}
    >
      <TableBody>
        {groups.map(({ semester, label, courses }) => {
          const isCompletedRow = semester === '1-1~2-1';
          return (
            <TableRow key={semester}>
              <TableCell
                component="th"
                scope="row"
                sx={{
                  width: { xs: 76, sm: 100 },
                  px: 1.3,
                  py: 1.25,
                  verticalAlign: 'top',
                  bgcolor: 'action.hover',
                  borderRight: 1,
                  color: 'primary.main',
                  fontWeight: 700,
                }}
              >
                {label}
              </TableCell>
              <TableCell sx={{ px: 1.15, py: 1, minWidth: 0, overflow: 'hidden' }}>
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  {courses.map((course) => {
                    const isFixed = Boolean(course.fixedCompleted);
                    const college = AdvisorRepository.getSchoolCourseCollege(
                      course.code,
                      customSchoolCourses?.[course.code]?.colleges,
                    );
                    const imTagStyle = getFutureImTagStyles(
                      AdvisorRepository.getFutureImCurriculumTag(course.code),
                      themeMode,
                    );
                    return (
                      <Chip
                        key={course.code}
                        size="small"
                        variant="outlined"
                        title={imTagStyle ? `${course.name}（${imTagStyle.fullLabel}）` : undefined}
                        label={
                          <>
                            {course.name} ·{' '}
                            <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                              {course.credits} cr{' '}
                              <Box
                                component="abbr"
                                title={college?.name ?? '授课学院待确认'}
                                sx={{
                                  color: imTagStyle ? imTagStyle.textColor : 'text.secondary',
                                  opacity: imTagStyle ? 0.85 : 1,
                                  textDecoration: 'none',
                                }}
                              >
                                {college?.abbreviation ?? '待'}
                              </Box>
                            </Box>
                          </>
                        }
                        onClick={() => onOpenCourse(course.code, semester)}
                        onPointerEnter={() => preloadSchoolDetail(course.code)}
                        onFocus={() => preloadSchoolDetail(course.code)}
                        onTouchStart={() => preloadSchoolDetail(course.code)}
                        onDelete={isFixed ? undefined : () => onRemoveCourse(course.code)}
                        sx={{
                          height: 'auto',
                          minHeight: 24,
                          maxWidth: '100%',
                          py: 0.2,
                          ...(imTagStyle && {
                            bgcolor: imTagStyle.bgcolor,
                            borderColor: imTagStyle.borderColor,
                            borderWidth: 1.5,
                            color: imTagStyle.textColor,
                            '&:hover': { bgcolor: imTagStyle.hoverBg },
                            '& .MuiChip-deleteIcon': {
                              color: imTagStyle.borderColor,
                              '&:hover': { color: imTagStyle.textColor },
                            },
                          }),
                          '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
                          '& .MuiChip-deleteIcon': { flexShrink: 0 },
                        }}
                      />
                    );
                  })}
                  {!isCompletedRow && (
                    <Tooltip title={`${label}添加课程`}>
                      <IconButton
                        size="small"
                        color="primary"
                        aria-label={`${label}添加校内课`}
                        onClick={() => onAddCourse(semester)}
                        onPointerEnter={preloadSchoolCatalog}
                        onFocus={preloadSchoolCatalog}
                        onTouchStart={preloadSchoolCatalog}
                        sx={{
                          width: 28,
                          height: 24,
                          borderRadius: 1.5,
                          border: 1,
                          borderStyle: 'dashed',
                          borderColor: 'primary.main',
                        }}
                      >
                        <AddRoundedIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  )}
                </Stack>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  </Box>
));
