import React from 'react';
import {
  Box,
  Chip,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { ResetCycleIcon } from '../../../components/AppIcons';
import {
  EMPTY_EXPORT_IDENTITY,
  type ExportIdentity,
  formatUtcPlus8Date,
} from '../../../services/export/exportIdentity';

interface ExportIdentityFieldsProps {
  value: ExportIdentity;
  onChange: (next: ExportIdentity) => void;
}

const COMPACT_INPUT_SX = {
  '& .MuiInputBase-input': { fontSize: 13, py: 0.75 },
  '& .MuiInputLabel-root': { fontSize: 12.5 },
} as const;

/** Ephemeral in-memory student/advisor fields injected only into locally generated .docx exports. */
export const ExportIdentityFields: React.FC<ExportIdentityFieldsProps> = React.memo(
  ({ value, onChange }) => {
    const todayUtc8 = formatUtcPlus8Date();
    const hasAnyInput = Object.values(value).some((v) => v.trim().length > 0);
    const setField = (key: keyof ExportIdentity) => (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange({ ...value, [key]: e.target.value });
    };

    return (
      <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, bgcolor: 'background.default' }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          gap={0.75}
          sx={{ mb: 1.1 }}
        >
          <Stack direction="row" alignItems="baseline" spacing={0.75} flexWrap="wrap" useFlexGap>
            <Typography variant="body2" fontWeight={700}>
              临时信息
            </Typography>
            <Typography variant="caption" color="text.secondary">
              仅本地内存，不保存、不上传
            </Typography>
          </Stack>
          <Stack direction="row" alignItems="center" spacing={0.5}>
            <Tooltip title="UTC+8 系统日期（自动写入制定日期，不可修改）">
              <Chip
                size="small"
                variant="outlined"
                label={todayUtc8}
                sx={{ fontFamily: 'monospace', fontSize: 11, height: 22 }}
              />
            </Tooltip>
            {hasAnyInput && (
              <Tooltip title="清空临时信息">
                <IconButton
                  size="small"
                  aria-label="清空临时信息"
                  onClick={() => onChange(EMPTY_EXPORT_IDENTITY)}
                  sx={{ p: 0.35 }}
                >
                  <ResetCycleIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        </Stack>

        <Stack spacing={0.9}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
              gap: 0.85,
            }}
          >
            <TextField
              size="small"
              label="学生姓名"
              value={value.studentName}
              onChange={setField('studentName')}
              sx={COMPACT_INPUT_SX}
            />
            <TextField
              size="small"
              label="学号"
              value={value.studentId}
              onChange={setField('studentId')}
              sx={COMPACT_INPUT_SX}
            />
            <TextField
              size="small"
              label="班级"
              value={value.studentClass}
              onChange={setField('studentClass')}
              sx={COMPACT_INPUT_SX}
            />
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
              gap: 0.85,
            }}
          >
            <TextField
              size="small"
              label="导师姓名"
              value={value.advisorName}
              onChange={setField('advisorName')}
              sx={COMPACT_INPUT_SX}
            />
            <TextField
              size="small"
              label="导师职称"
              value={value.advisorTitle}
              onChange={setField('advisorTitle')}
              sx={COMPACT_INPUT_SX}
            />
            <TextField
              size="small"
              label="所属学院"
              value={value.advisorCollege}
              onChange={setField('advisorCollege')}
              sx={COMPACT_INPUT_SX}
            />
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
              gap: 0.85,
            }}
          >
            <TextField
              size="small"
              label="导师研究方向"
              value={value.advisorDirection}
              onChange={setField('advisorDirection')}
              sx={COMPACT_INPUT_SX}
            />
            <TextField
              size="small"
              label="导师个人简介"
              value={value.advisorBio}
              onChange={setField('advisorBio')}
              sx={COMPACT_INPUT_SX}
            />
          </Box>
        </Stack>
      </Paper>
    );
  },
);
